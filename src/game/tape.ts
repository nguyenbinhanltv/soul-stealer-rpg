/**
 * Writes down what a run was played with, so that the board can play it again (replay.ts): the stick, the keys, and
 * any change of season by hand. The seed is not on the tape. The board deals it, and knows it.
 *
 * A tape is read by the same version of the rules that wrote it, so its form may change at any time. What he keeps in his browser
 * is older than that, so whatever compat.ts lets through has to be read as well.
 *
 *   his calling and what he had sworn (vows.ts), season at the start, slashes by himself (0 or 1), his arms, then as often as something changes:
 *   what changed and which keys are down (varint), the stick (2 bytes, if it moved), the season (1 byte, if it changed),
 *   for how many ticks (varint)
 */
import { ARMS_ORDER, BIOME_ORDER, CALLING_ORDER } from './config';
import { Math } from './exact';
import type { ArmsId, BiomeId, CallingId, OathId, PlayerInput, RunOptions, Sim, SimDebug } from './types';
import { markOf, vowsOf } from './vows';

/** Hands off. A key that is missing here is an error to the compiler, so none can be forgotten on the tape. */
const nothing = (): PlayerInput => ({ moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false, wheel: false, myriad: false, formation: false, cycleTarget: false, toggleAuto: false });
/** What came later stands above the bits of all other keys, in the order in which it came, so that a tape from before still says the same. */
const LATER = ['preciseDash', 'thrust', 'chain'] as const;
type Key = Exclude<keyof PlayerInput, 'moveX' | 'moveZ' | (typeof LATER)[number]>;
const KEYS = Object.keys(nothing()).filter((key) => key !== 'moveX' && key !== 'moveZ') as Key[];

/** The stick has this many steps each way. 70 of 99 is the root of a half to four digits, so walking slantwise loses nothing. */
const STEPS = 99;
const STICK = 1;
const SEASON = 2;
/** The first tapes had no byte for the calling. It is this much above its place in the list, where a season never is, so that they are
 * told apart, and a page from before turns down a tape that it would take for the swordsman's. */
const CALLED = 128;
/** The mark of his vows stands above the place of his calling, for which that leaves so much room. Without any the byte is what it was
 * before there were some, and rules that know none turn one with a mark down. */
const VOWED = 16;

/** Whole steps towards the middle. Never -0, which would not come back from the tape. */
const stepsOf = (axis: number) => (Math.max(-1, Math.min(1, axis)) * STEPS) | 0;

/** Grows as it is written. */
class Writer {
  private bytes = new Uint8Array(1024);
  private size = 0;

  byte(value: number): void {
    if (this.size === this.bytes.length) {
      const wider = new Uint8Array(this.size * 2);
      wider.set(this.bytes);
      this.bytes = wider;
    }
    this.bytes[this.size++] = value;
  }

  /** Seven bits a byte, the lowest first. */
  number(value: number): void {
    let left = value;
    for (; left > 127; left >>>= 7) this.byte((left & 127) | 128);
    this.byte(left);
  }

  get written(): Uint8Array<ArrayBuffer> {
    return this.bytes.slice(0, this.size);
  }
}

class Recorder {
  private readonly out = new Writer();
  private keys = 0;
  private x = 0;
  private z = 0;
  /** What is on the tape already. */
  private writtenX = 0;
  private writtenZ = 0;
  private ticks = 0;
  /** Chosen by hand since the last tick. */
  private season = -1;

  constructor(calling: CallingId, vows: readonly OathId[], biome: BiomeId, autoSlash: boolean, arms: ArmsId) {
    this.out.byte(CALLED + VOWED * markOf(vows) + CALLING_ORDER.indexOf(calling));
    this.out.byte(BIOME_ORDER.indexOf(biome));
    this.out.byte(autoSlash ? 1 : 0);
    this.out.byte(ARMS_ORDER.indexOf(arms));
  }

  private flush(): void {
    if (this.ticks === 0) return;
    const moved = this.x !== this.writtenX || this.z !== this.writtenZ;
    this.out.number((this.keys << 2) | (this.season >= 0 ? SEASON : 0) | (moved ? STICK : 0));
    if (moved) {
      this.out.byte(this.x + STEPS);
      this.out.byte(this.z + STEPS);
    }
    if (this.season >= 0) this.out.byte(this.season);
    this.out.number(this.ticks);
    this.writtenX = this.x;
    this.writtenZ = this.z;
    this.season = -1;
    this.ticks = 0;
  }

  /** One tick. The stick is already in whole steps. */
  tick(keys: number, x: number, z: number): void {
    if (keys !== this.keys || x !== this.x || z !== this.z) {
      this.flush();
      this.keys = keys;
      this.x = x;
      this.z = z;
    }
    this.ticks++;
  }

  turn(biome: BiomeId): void {
    this.flush();
    this.season = BIOME_ORDER.indexOf(biome);
  }

  end(): Uint8Array<ArrayBuffer> {
    this.flush();
    return this.out.written;
  }
}

/** Only a local reader may supply this. The ranked reader always uses the course of its rules bundle. */
export type LocalRoute = 'pond' | NonNullable<RunOptions['workshop']>;

export interface RecordedSim extends Sim {
  /** Ends the recording and hands it over. Null if there is none, or if a debug shortcut had a hand in the run. */
  takeTape(): Uint8Array<ArrayBuffer> | null;
  snapshotTape(): Uint8Array<ArrayBuffer> | null;
  resumeTape(bytes: Uint8Array, seed: number, route?: LocalRoute): () => boolean;
}

/** The same simulation, which writes down what it is given. */
export function recorded(sim: Sim): RecordedSim {
  let recorder: Recorder | null = null;
  let localRoute = false;
  const steady = nothing();
  const stop = () => {
    recorder = null;
  };
  /** Whoever uses a shortcut plays no run that counts. */
  const spoiling = (debug: SimDebug): SimDebug =>
    Object.fromEntries(
      Object.entries(debug).map(([name, shortcut]: [string, (...args: never[]) => unknown]) => [
        name,
        (...args: never[]) => {
          stop();
          return shortcut(...args);
        },
      ]),
    ) as unknown as SimDebug;
  let restoring = false;
  const self: RecordedSim = {
    state: sim.state,
    snapshotTape: () => recorder?.end() ?? null,
    resumeTape(bytes, seed, route) {
      // Decoded axes already represent integer steps. Do not truncate a second time.
      const next = openTape(self, bytes, seed, undefined, route);
      return () => {
        restoring = true;
        try { return next(); } finally { restoring = false; }
      };
    },
    step(input) {
      const x = restoring ? Math.round(input.moveX * STEPS) : stepsOf(input.moveX);
      const z = restoring ? Math.round(input.moveZ * STEPS) : stepsOf(input.moveZ);
      // Tapes from before `preciseDash` use live aim.
      steady.preciseDash = !!input.preciseDash && input.dash;
      steady.thrust = !!input.thrust;
      steady.chain = !!input.chain;
      let keys = 0;
      for (let i = 0; i < LATER.length; i++) if (steady[LATER[i]]) keys |= 1 << (KEYS.length + i);
      for (let i = 0; i < KEYS.length; i++) {
        steady[KEYS[i]] = input[KEYS[i]];
        if (input[KEYS[i]]) keys |= 1 << i;
      }
      // The simulation gets what is on the tape, not what the thumb did.
      steady.moveX = x / STEPS;
      steady.moveZ = z / STEPS;
      recorder?.tick(keys, x, z);
      sim.step(steady);
    },
    drainEvents: (reuse) => sim.drainEvents(reuse),
    startRun(options: RunOptions = {}) {
      // A real run can visit all four workshops. Only a supplied route or a shortcut disqualifies it.
      localRoute = !!(options.workshop || options.pondOnly);
      recorder = new Recorder(options.calling ?? 'sword', options.vows ?? [], options.biome ?? sim.state.biome, sim.state.player.autoSlash, options.arms ?? 'pair');
      sim.startRun(options);
    },
    /** The board knows nothing of duels. */
    startDuel(kind, seed) {
      stop();
      sim.startDuel(kind, seed);
    },
    toTitle(calling) {
      stop();
      sim.toTitle(calling);
    },
    show(exhibit, acting) {
      stop();
      sim.show(exhibit, acting);
    },
    setBiome(biome) {
      recorder?.turn(biome);
      sim.setBiome(biome);
    },
    debug: spoiling(sim.debug),
    takeTape() {
      const tape = localRoute ? null : recorder?.end() ?? null;
      stop();
      return tape;
    },
  };
  return self;
}

/** Gives a tape back. Whatever is wrong with it ends in an error, because it comes from outside. */
class Reader {
  private at = 0;

  constructor(private readonly bytes: Uint8Array) {}

  bookmark(){
    const offset=this.at;
    return ()=>{this.at=offset;};
  }

  get done(): boolean {
    return this.at === this.bytes.length;
  }

  byte(most: number): number {
    const value = this.done ? 256 : this.bytes[this.at++];
    if (value > most) throw new Error('not a tape');
    return value;
  }

  /** Whose it is, and what he had sworn. One from before there were callings begins with the season, and is the swordsman's. */
  self(): Required<Pick<RunOptions, 'calling' | 'vows'>> {
    if (this.bytes[this.at] < CALLED) return { calling: 'sword', vows: [] };
    const said = this.byte(255) - CALLED, calling = CALLING_ORDER[said % VOWED];
    if (!calling) throw new Error('not a tape');
    return { calling, vows: vowsOf(Math.floor(said / VOWED)) };
  }

  number(): number {
    let value = 0;
    for (let shift = 0; shift < 28; shift += 7) {
      const part = this.byte(255);
      value |= (part & 127) << shift;
      if (part < 128) return value;
    }
    throw new Error('not a tape');
  }
}

/** Whether this key has been down anywhere on a tape. */
export function isPressed(bytes: Uint8Array, key: (typeof LATER)[number]): boolean {
  const reader = new Reader(bytes);
  const bit = 1 << (2 + KEYS.length + LATER.indexOf(key));
  reader.self();
  for (let i = 0; i < 3; i++) reader.byte(255);
  while (!reader.done) {
    const head = reader.number();
    if (head & bit) return true;
    for (let i = (head & STICK ? 2 : 0) + (head & SEASON ? 1 : 0); i > 0; i--) reader.byte(255);
    reader.number();
  }
  return false;
}

/** Plays a tape on a simulation that has just been made, and calls `each` after every tick. */
export function playTape(sim: Sim, bytes: Uint8Array, seed: number, each: () => void): void {
  const next = openTape(sim, bytes, seed);
  while (next()) each();
}

/** One tick per call so the viewer can stop between inputs. */
export function openTape(sim: Sim, bytes: Uint8Array, seed: number, observe?: (input: Readonly<PlayerInput>) => void, route?: LocalRoute) {
  const reader = new Reader(bytes);
  const self = reader.self();
  const biome = BIOME_ORDER[reader.byte(BIOME_ORDER.length - 1)];
  sim.state.player.autoSlash = reader.byte(1) === 1;
  const arms = ARMS_ORDER[reader.byte(ARMS_ORDER.length - 1)];
  sim.startRun({ seed, biome, arms, ...self, ...(route === 'pond' ? { pondOnly: true } : route && { workshop: route }) });
  const input = nothing();
  let left = 0;
  const next = () => {
    while (!left) {
      if (reader.done) return false;
      const head = reader.number();
      if (head & STICK) {
        input.moveX = (reader.byte(2 * STEPS) - STEPS) / STEPS;
        input.moveZ = (reader.byte(2 * STEPS) - STEPS) / STEPS;
      }
      if (head & SEASON) sim.setBiome(BIOME_ORDER[reader.byte(BIOME_ORDER.length - 1)]);
      for (let i = 0; i < KEYS.length; i++) input[KEYS[i]] = ((head >> (2 + i)) & 1) === 1;
      for (let i = 0; i < LATER.length; i++) input[LATER[i]] = ((head >> (2 + KEYS.length + i)) & 1) === 1;
      left = reader.number();
    }
    left--;
    sim.step(input);
    observe?.(input);
    return true;
  };
  return Object.assign(next,{bookmark(){
    const pos = reader.bookmark(), held={...input}, remaining=left;
    return ()=>{pos(); Object.assign(input,held); left=remaining;};
  }});
}
