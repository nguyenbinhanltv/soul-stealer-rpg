/** Real runs of the Tower, and what somebody can make of the tape of another. */
import { outcomeOf } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import { Bot, IDLE, SENSIBLE } from './bot';

/** Fights until this floor and then puts up with everything. */
export function playUntil(floor: number, seed: number) {
  const sim = recorded(createSim());
  sim.startRun({ seed, biome: 'winter' });
  const bot = new Bot(seed, SENSIBLE);
  while (sim.state.phase === 'playing') {
    sim.step(sim.state.wave.number < floor ? bot.decide(sim.state) : IDLE);
    sim.drainEvents();
  }
  const { details: _, ...result } = outcomeOf(sim.state);
  return { result, tape: sim.takeTape()! };
}

// The form of a tape stands in src/game/tape.ts. His calling, the season, the slashes and the arms are a byte each.
const [HEAD, STICK, SEASON, ANOTHER_TARGET] = [4, 1, 2, 1 << 10];
type Stretch = { keys: number; stick: [x: number, z: number]; moved: boolean; season?: number; ticks: number };
type Tape = { start: number[]; stretches: Stretch[] };

function read(bytes: Uint8Array): Tape {
  let at = HEAD;
  const number = () => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const part = bytes[at++];
      value |= (part & 127) << shift;
      if (part < 128) return value;
    }
  };
  const stretches: Stretch[] = [];
  let stick: Stretch['stick'] = [99, 99];
  while (at < bytes.length) {
    const head = number(),
      moved = !!(head & STICK);
    if (moved) stick = [bytes[at++], bytes[at++]];
    const season = head & SEASON ? bytes[at++] : undefined;
    stretches.push({ keys: head & ~(STICK | SEASON), stick, moved, season, ticks: number() });
  }
  return { start: [...bytes.slice(0, HEAD)], stretches };
}
function write({ start, stretches }: Tape, padded = false): Uint8Array {
  const number = (value: number) => {
    const parts = [];
    for (; value > 127; value >>>= 7) parts.push((value & 127) | 128);
    return padded ? [...parts, value | 128, 0] : [...parts, value];
  };
  const one = ({ keys, stick, moved, season, ticks }: Stretch) =>
    [...number(keys | (moved ? STICK : 0) | (season === undefined ? 0 : SEASON)), ...(moved ? stick : []), ...(season === undefined ? [] : [season]), ...number(ticks)];
  return Uint8Array.from([...start, ...stretches.flatMap(one)]);
}

/** Ends a little before he falls, so it comes to another time and is no tape that anybody has seen. */
export function cutShort(bytes: Uint8Array): Uint8Array {
  const { start, stretches } = read(bytes),
    last = stretches.at(-1)!;
  return write({ start, stretches: [...stretches.slice(0, -1), { ...last, ticks: last.ticks - 30 }] });
}
/** The same run, written in other ways. */
export function otherwise(bytes: Uint8Array): Record<'split' | 'padded' | 'repeated' | 'idle', Uint8Array> {
  const tape = read(bytes),
    { start, stretches } = tape;
  const again = (it: Stretch, ticks: number): Stretch => ({ ...it, moved: false, season: undefined, ticks });
  const [first, ...rest] = stretches;
  return {
    split: write({ start, stretches: stretches.flatMap((it) => (it.ticks > 1 ? [{ ...it, ticks: 1 }, again(it, it.ticks - 1)] : [it])) }),
    padded: write(tape, true),
    repeated: write({ start, stretches: stretches.map((it) => ({ ...it, moved: true })) }),
    // There is nobody to aim at yet in the first moment.
    idle: write({ start, stretches: [{ ...first, keys: first.keys | ANOTHER_TARGET, ticks: 1 }, again(first, first.ticks - 1), ...rest].filter((it) => it.ticks > 0) }),
  };
}
