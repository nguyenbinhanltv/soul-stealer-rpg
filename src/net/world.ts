import { t } from '../i18n';
import { FORMER, unpack, VERSION, type Frame, type Input, type Intent, type Pose, type Reply } from '../world/protocol';
import { type Hero } from '../world/build';
import { single } from '../world/skills';
import { versionSpoken } from './account';
import { decodeFrame } from '../world/wire';
import { say, spoken, type Word } from '../world/say';

let ahead = 0;
/** Waits are kept in the server's time, and the clock of a phone can be minutes off. */
export const serverNow = () => Date.now() + ahead;

export class WorldLink {
  readonly actors = new Map<string, Pose>();
  readonly companions = new Set<string>();
  frame?: Frame;
  hero?: Hero;
  me = '';
  private epoch = '';
  private socket?: WebSocket;
  private seq = 0;
  private slots = new Map<number, string>();
  private retry = 0;
  private timer = 0;
  private closed = false;
  private ready = false;
  get connected() {
    return this.ready && !this.closed;
  }
  private reconnecting = false;
  private saving = false;
  private readonly stop = new AbortController();
  /** What this page says to the server, which decides it for each fighter. */
  private version = VERSION;
  /** Takes the place of the server while somebody chooses a calling, see `Rehearsal`. */
  private local?: (command: Intent, seq: number) => void;
  /** On stage the camera looks at all of them from the front. */
  staged = false;
  /** Whether the way leads to the arena instead of the world. Afterwards it is where the last frame came from. */
  arena = false;
  /** They can be nowhere else so far, so the way out of it leads to the lobby. */
  arenaOnly?: boolean;
  constructor(
    private receive: (msg: Reply) => void,
    /** How the connection is, for as long as there is something to say about it. */
    private state: (s: Word) => void,
  ) {
    // Waiting for a TCP close can use up the entire 30 second return window.
    window.addEventListener(
      'offline',
      () => {
        if (this.socket && this.ready) this.reconnect(this.socket);
      },
      { signal: this.stop.signal },
    );
  }
  /** Plays against rules in the page. Whatever was shown before is gone, also when it ends. */
  rehearse(local?: (command: Intent, seq: number) => void, staged = false) {
    this.local = local;
    this.staged = staged;
    this.me = this.epoch = '';
    this.hero = this.frame = undefined;
    this.actors.clear();
    this.slots.clear();
  }
  connect(take = false) {
    if (this.closed) return;
    if (this.local) this.rehearse();
    clearTimeout(this.timer);
    this.ready = false;
    this.reconnecting = false;
    const url = new URL('/world/live', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.version = versionSpoken() || VERSION;
    url.searchParams.set('v', String(this.version));
    if (take) url.searchParams.set('take', '1');
    if (this.epoch) url.searchParams.set('resume', this.epoch);
    if (this.arena) url.searchParams.set('arena', '1');
    const ws = (this.socket = new WebSocket(url));
    ws.binaryType = 'arraybuffer';
    let last = performance.now();
    const watch = () => {
      if (this.closed || this.socket !== ws || this.reconnecting) return;
      // Normally the server sends a frame every 67 ms. During a write stall
      // it pauses simulation but the gateway still pings every five seconds.
      const left = (this.ready && !this.saving ? 3000 : 10000) - (performance.now() - last);
      if (left <= 0) this.reconnect(ws);
      else this.timer = window.setTimeout(watch, Math.min(3000, left));
    };
    watch();
    ws.onmessage = (e) => {
      if (this.closed || this.socket !== ws || this.reconnecting) return;
      last = performance.now();
      this.take(typeof e.data === 'string' ? JSON.parse(e.data) : decodeFrame(new Uint8Array(e.data)));
    };
    ws.onclose = (e) => {
      if (this.closed || this.socket !== ws || this.reconnecting) return;
      clearTimeout(this.timer);
      this.ready = false;
      if (e.code === 4001 || e.code === 4002) return;
      if (e.code === 4004) {
        this.state('');
        const moved = e.reason === 'Account moved';
        this.receive({ op: 'blocked', ...(moved ? { message: t('account.gameMoved') } : spoken(say('gate.deviceOver'))) });
        return;
      }
      if (e.code === 4003) {
        this.state(say('field.movedTab'));
        return;
      }
      this.reconnect(ws);
    };
  }
  take(msg: Reply) {
    if (msg.op === 'ping') {
      this.send({ op: 'pong', nonce: msg.nonce });
      return;
    }
    if (msg.op === 'welcome') {
      this.ready = true;
      if (msg.at) ahead = msg.at - Date.now();
      this.hero = msg.hero;
      this.me = msg.me;
      this.arenaOnly = msg.arenaOnly;
      this.epoch = msg.epoch;
      this.seq = 0;
      this.retry = 0;
      this.saving = false;
      this.actors.clear();
      this.companions.clear();
      this.frame = undefined;
      this.state('');
    }
    if (msg.op === 'hero') this.hero = msg.hero;
    if (msg.op === 'saving') {
      this.saving = msg.active;
      this.state(this.saving ? say('field.saving') : '');
    }
    // What the server closes now stays closed.
    if (msg.op === 'tower') this.dispose();
    if (msg.op === 'blocked') {
      clearTimeout(this.timer);
      this.ready = false;
      this.state('');
    }
    if (msg.op === 'team') {
      this.companions.clear();
      for (const m of msg.members) if (m.id !== this.me) this.companions.add(m.id);
    }
    if (msg.op === 'frame') {
      if (msg.full) {
        this.actors.clear();
        this.slots.clear();
      }
      for (const slot of msg.removed) {
        this.actors.delete(this.slots.get(slot)!);
        this.slots.delete(slot);
      }
      msg.actors.forEach((data, i) => {
        this.slots.set(msg.slots[i], data[0]);
        this.actors.set(data[0], unpack(data));
      });
      for (const [slot, x, z, face, hp, anim, until, warn, radius] of msg.motion) {
        const a = this.actors.get(this.slots.get(slot)!);
        if (!a) {
          this.send({ op: 'sync' });
          break;
        }
        Object.assign(a, { x: x / 100, z: z / 100, face: face / 100, hp, anim, until, warn, radius });
      }
      for (const e of msg.events) if (e.who !== undefined) e.actor = this.slots.get(e.who);
      this.frame = msg;
      this.arena = !!msg.arena;
      if (!this.actors.has(this.me)) this.send({ op: 'sync' });
    }
    this.receive(msg);
  }
  private reconnect(ws: WebSocket) {
    if (this.closed || this.socket !== ws || this.reconnecting) return;
    clearTimeout(this.timer);
    this.ready = false;
    this.reconnecting = true;
    this.state(say('field.reconnecting'));
    ws.close();
    this.timer = window.setTimeout(() => void this.resume(ws), Math.min(5000, 500 * 2 ** this.retry++));
  }
  private async resume(previous: WebSocket) {
    // A failed upgrade does not tell the browser whether the session expired or the server is restarting.
    if (this.retry >= 3) {
      try {
        const r = await fetch('/world/session', { signal: AbortSignal.any([this.stop.signal, AbortSignal.timeout(3500)]) });
        const info = r.ok ? await r.json() : undefined;
        if (this.closed || this.socket !== previous) return;
        if (info && (info.v !== this.version || !info.name || info.leaving)) {
          this.state('');
          const why = info.v !== this.version ? 'gate.outdated' : info.leaving ? 'gate.leavingReload' : 'gate.overUseCode';
          this.receive({ op: 'blocked', ...spoken(say(why)) });
          return;
        }
      } catch {
        /* The service may still be offline. Keep the bounded reconnect interval. */
      }
    }
    if (!this.closed && this.socket === previous) this.connect();
  }
  private send(command: Intent) {
    if (this.local) {
      this.local(command, ++this.seq);
      return this.seq;
    }
    if (this.saving && command.op !== 'pong' && command.op !== 'leave') return 0;
    if (!this.ready || !this.epoch || this.socket?.readyState !== WebSocket.OPEN) return 0;
    this.socket.send(JSON.stringify({ ...command, seq: ++this.seq, epoch: this.epoch }));
    return this.seq;
  }
  input(data: Input) {
    return this.send({ op: 'input', data: !this.local && this.version === FORMER ? single(data) : data });
  }
  action(arg: string) {
    if (this.hero) this.send({ op: 'action', arg, id: crypto.randomUUID(), version: this.hero.version });
  }
  dispose() {
    this.closed = true;
    this.stop.abort();
    clearTimeout(this.timer);
    this.send({ op: 'leave' });
    this.socket?.close();
  }
}
