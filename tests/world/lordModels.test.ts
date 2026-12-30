import { Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { WorldLords } from '../../src/render/worldLords';
import type { Dungeon } from '../../src/world/runs';

const made: { kind: string; gone: boolean }[] = [];
vi.mock('../../src/render/lords/index', () => {
  const show = (kind: string) =>
    class {
      private readonly it = { kind, gone: false };
      constructor() {
        made.push(this.it);
      }
      draw() {}
      dispose() {
        this.it.gone = true;
      }
    };
  return { shows: { dragon: show('dragon'), giant: show('giant'), fox: show('fox') } };
});
/** A library whose models arrive when the test says so, and the page in front of a door. */
function shelf() {
  const held = new Set<string>(),
    asked: { name: string; come(): void; fail(): void }[] = [];
  const assets = {
    loadLate: (_: AbortSignal, __: unknown, [name]: string[]) =>
      new Promise<void>((yes, no) =>
        asked.push({ name, come: () => (held.add(name), yes()), fail: () => no(Error('No line')) }),
      ),
    drop: (name: string) => void held.delete(name),
  };
  const lords = new WorldLords({ scene: new Scene() } as never, {} as never, assets as never, new AbortController().signal);
  let now = 0;
  /** So many seconds before this door, or away from all of them. */
  const stay = async (door: Dungeon | undefined, seconds: number) => {
    lords.door = door;
    for (let s = 0; s < seconds; s++) {
      lords.draw({} as never, [], { x: 0, z: 0 }, 0, 1, now / 1000, (now += 1000));
      await vi.dynamicImportSettled();
    }
  };
  return { held, asked, stay, lords, names: () => asked.map((a) => a.name) };
}
const settled = () => new Promise((yes) => setTimeout(yes));

it('asks for a lord once, however slow the line is, and again only after it has failed', async () => {
  made.length = 0;
  const { asked, stay, names, held } = shelf();
  await stay('fox', 50);
  expect(names()).toEqual(['fox']);
  asked[0].fail();
  await settled();
  await stay('fox', 1);
  expect(names()).toEqual(['fox', 'fox']);
  asked[1].come();
  await settled();
  await stay('fox', 40);
  expect([names().length, [...held], made]).toEqual([2, ['fox'], [{ kind: 'fox', gone: false }]]);
});
it('gives a lord back who arrives when nobody stands at his door any more', async () => {
  made.length = 0;
  const { asked, stay, names, held } = shelf();
  await stay('dragon', 5);
  await stay('giant', 5);
  asked[0].come();
  asked[1].come();
  await settled();
  expect([names(), [...held], made]).toEqual([['dragon', 'giant'], ['giant'], [{ kind: 'giant', gone: false }]]);
  // Back at a door from which he has gone meanwhile, before he was here: he is not asked for a second time either.
  await stay('fox', 3);
  await stay('dragon', 3);
  await stay('fox', 3);
  expect(names()).toEqual(['dragon', 'giant', 'fox', 'dragon']);
  asked[2].come();
  asked[3].come();
  await settled();
  expect([...held]).toEqual(['fox']);
  // And a minute after the last one has gone, nothing is left.
  await stay(undefined, 63);
  expect([held.size, made.every((m) => m.gone)]).toEqual([0, true]);
});
