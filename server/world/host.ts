import { fork } from 'node:child_process';
import { RuleError } from '../../src/world/build';
import { HZ } from '../../src/world/protocol';
import type { Said } from '../../src/world/say';
import { Arena, type ArenaBoot } from './arena';
import { Region, type Question, type Instruction, type Boot, type RegionEvent, type Runtime } from './region';
import type { Positions } from './store';
import { Timing } from './timing';

type Stats = {
  pid: number;
  tick: number;
  population: number;
  hunts?: number;
  tickP95: number;
  tickP99: number;
  cpu: number;
  rss: number;
  rate: number;
  duration: ReturnType<Timing['snapshot']>;
  backlog: number;
  missed: number;
  overrunStreak: number;
};
export const percentile = (values: number[], p: number) =>
  values.length ? [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1] : 0;
export type RegionPort = {
  send(value: Instruction): void;
  ask(value: Question): Promise<Positions>;
  dispose(): void;
  stats?: Stats;
};
type Opener<B> = (boot: B, emit: (m: RegionEvent) => void, lost: () => void) => Promise<RegionPort>;
export type OpenRegion = Opener<Boot>;
export type OpenArena = Opener<ArenaBoot>;
type AnyBoot = Boot | ArenaBoot;
const begin = (boot: AnyBoot, emit: (m: RegionEvent) => void): Runtime =>
  boot.area === 'arena' ? new Arena(boot, emit) : new Region(boot, emit);
export const unavailable = () => new RuleError('gate.regionRests');

type Inbound = { op: 'boot'; boot: AnyBoot } | { op: 'ask'; q: Question; id: number } | Instruction;
type Outbound =
  | { op: 'ready' }
  | { op: 'answer'; id: number; refused?: Said; positions: Positions }
  | { op: 'metrics'; stats: Stats }
  | RegionEvent;

/** Use the same simulation in deterministic tests, with no wall clock or network. */
export const localRegion: Opener<AnyBoot> = async (boot, emit) => {
  const place = begin(boot, emit);
  return { send: (m) => place.handle(m), ask: async (q) => place.ask(q), dispose: () => {} };
};

export const forkRegion: Opener<AnyBoot> = (boot, emit, lost) =>
  new Promise((resolve, reject) => {
    const child = fork(process.argv[1], ['--region', boot.area], {
      env: { NODE_ENV: 'production' },
      execArgv: [],
      serialization: 'advanced',
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    });
    let serial = 0,
      ready = false,
      end = false,
      heartbeat = Date.now(),
      looked = heartbeat,
      wokeAt = -Infinity;
    const pending = new Map<
      number,
      { resolve: (result: Positions) => void; reject: (err: unknown) => void; timer: NodeJS.Timeout }
    >();
    const watchdog = setInterval(() => {
      const now = Date.now();
      // This process stood still itself, and what the region sent meanwhile is read only after this.
      if (now - looked > 3000) heartbeat = wokeAt = now;
      looked = now;
      if (now - heartbeat > 5000) close(true);
    }, 1000);
    function close(unexpected: boolean) {
      if (end) return;
      end = true;
      clearInterval(watchdog);
      for (const p of pending.values()) {
        clearTimeout(p.timer);
        p.reject(unavailable());
      }
      pending.clear();
      if (child.exitCode === null && child.signalCode === null) child.kill(unexpected ? 'SIGKILL' : 'SIGTERM');
      if (!ready) reject(unavailable());
      else if (unexpected) lost();
    }
    function send(value: Inbound) {
      if (end) return;
      if (!child.connected) return close(true);
      child.send(value, (err) => {
        if (err) close(true);
      });
    }
    const port: RegionPort = {
      send,
      ask(q) {
        if (end) return Promise.reject(unavailable());
        return new Promise((resolve, reject) => {
          const id = ++serial;
          const timer = setTimeout(() => {
            const request = pending.get(id);
            if (!request) return;
            const now = Date.now();
            // Either this timer or the watchdog can run first after a pause.
            // Give queued IPC a single poll, never reset the five-second deadline.
            if (now - looked > 3000 || now - wokeAt < 100)
              request.timer = setTimeout(() => close(true), 100);
            else close(true);
          }, 5000);
          pending.set(id, { resolve, reject, timer });
          send({ op: 'ask', id, q });
        });
      },
      dispose() {
        close(false);
      },
    };
    child.on('exit', () => close(true));
    child.on('error', () => close(true));
    child.on('message', (m: Outbound) => {
      if (end) return;
      heartbeat = Date.now();
      if (m.op === 'ready') {
        ready = true;
        resolve(port);
      } else if (m.op === 'answer') {
        const p = pending.get(m.id);
        if (!p) return;
        clearTimeout(p.timer);
        pending.delete(m.id);
        if (m.refused) p.reject(new RuleError(m.refused));
        else p.resolve(m.positions);
      } else if (m.op === 'metrics') port.stats = m.stats;
      else emit(m);
    });
    send({ op: 'boot', boot });
  });

export function runRegion() {
  let region: Runtime | undefined;
  function send(msg: Outbound) {
    if (!process.connected) process.exit(0);
    process.send!(msg, (err: Error | null) => {
      if (err) process.exit(1);
    });
  }
  // Ctrl+C reaches the whole process group. The gateway asks for a last checkpoint and then ends this worker itself.
  process.on('SIGINT', () => {});
  process.once('disconnect', () => process.exit(0));
  process.on('message', (m: Inbound) => {
    if (m.op === 'boot') {
      if (region || m.boot.area !== process.argv[3]) throw Error('Invalid region');
      region = begin(m.boot, send);
      start(region);
      send({ op: 'ready' });
      return;
    }
    if (!region) throw Error('Missing region');
    if (m.op === 'ask') {
      try {
        send({ op: 'answer', id: m.id, positions: region.ask(m.q) });
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        send({ op: 'answer', id: m.id, positions: [], refused: e.said });
      }
    } else region.handle(m);
  });
  function start(runtime: Runtime) {
    const samples: number[] = [];
    const ticks = new Timing(),
      period = 1000 / HZ;
    let next = performance.now(),
      last = next,
      previous = process.cpuUsage(),
      total = 0,
      steps = 0;
    let backlog = 0,
      missed = 0,
      streak = 0,
      overrunStreak = 0;
    setInterval(() => {
      const now = performance.now();
      backlog = Math.max(backlog, Math.floor((now - next) / period));
      if (now - next > 500) {
        missed += Math.floor((now - next) / period);
        next = now;
      }
      for (let i = 0; i < 5 && next <= now; i++) {
        const at = performance.now();
        runtime.step();
        const elapsed = performance.now() - at;
        samples[total++ % 3600] = elapsed;
        ticks.record(elapsed);
        streak = elapsed > period ? streak + 1 : 0;
        overrunStreak = Math.max(streak, overrunStreak);
        steps++;
        next += period;
      }
      if (now - last < 1000) return;
      const usage = process.cpuUsage(previous);
      previous = process.cpuUsage();
      const stats: Stats = {
        pid: process.pid,
        tick: runtime.clock,
        population: runtime.population,
        hunts: runtime.hunts,
        tickP95: percentile(samples, 0.95),
        tickP99: percentile(samples, 0.99),
        duration: ticks.snapshot(),
        backlog,
        missed,
        overrunStreak,
        rate: (steps * 1000) / (now - last),
        cpu: (usage.user + usage.system) / (1000 * (now - last)),
        rss: process.memoryUsage.rss(),
      };
      send({ op: 'metrics', stats });
      steps = 0;
      last = now;
    }, 4);
  }
}
