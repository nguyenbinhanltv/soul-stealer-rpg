import { afterEach, expect, it, vi } from 'vitest';
import { Interest } from '../../server/world/interest';
import { WorldApp } from '../../src/engine/WorldApp';
import { freshHero } from '../../src/world/build';
import { heldKeys, key, slotKeys, type Input } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';

afterEach(() => vi.unstubAllGlobals());

function controls(preview = true) {
  const events = new EventTarget();
  vi.stubGlobal('window', events);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  vi.stubGlobal('HTMLInputElement', class {});
  vi.stubGlobal('requestAnimationFrame', () => 1);
  const app = new WorldApp(new EventTarget() as HTMLElement, () => {}, () => {}, () => {});
  const zone = new Zone('shore', 'press', preview);
  const self = zone.join('p', freshHero('Liễu'));
  zone.step();
  const frame = new Interest().frame(zone, self, 0);
  const commands: Input[] = [];
  app.menu = false;
  app.link.actors.set(self.id, self);
  Object.assign(app.link, {
    me: self.id, frame, ready: true,
    input: (data: Input) => commands.push(data),
  });
  const draw = () => (app as unknown as { loop(now: number): void }).loop(performance.now());
  const press = (type: 'keydown' | 'keyup', repeat = false) =>
    events.dispatchEvent(Object.assign(new Event(type), { code: 'KeyJ', repeat }));
  return { app, draw, press, frame, commands, blows: () => commands.filter(c => c.keys & key.slash) };
}

it('forwards a touch guard before the next draw, once, with the current movement axes', () => {
  const { app, draw, commands, blows } = controls();
  app.input.setStick(0.8, 0.6);
  app.input.press('slash');
  expect(commands).toEqual([{ x: 0.8, z: 0.6, keys: key.slash }]);
  app.input.press('slash');
  draw();
  draw();
  expect(blows()).toHaveLength(1);
  app.input.press('slash');
  expect(blows()).toHaveLength(2);
});

it('does not send a second guard on held keys, browser repeat or while a sheet is open', () => {
  const { app, press, draw, blows } = controls();
  press('keydown');
  expect(blows()).toHaveLength(1);
  press('keydown', true);
  draw();
  draw();
  expect(blows()).toHaveLength(1);
  press('keyup');
  draw();
  app.menu = true;
  press('keydown');
  expect(blows()).toHaveLength(1);
  app.menu = false;
  draw();
  expect(blows()).toHaveLength(1);
  press('keydown');
  expect(blows()).toHaveLength(2);
});

it('leaves a skill down that is held while he strikes', () => {
  const { app, draw, frame, commands } = controls();
  Object.assign(frame, { rests: {} });
  app.input.setSkill('e', true);
  draw();
  expect(commands.at(-1)).toMatchObject({ keys: slotKeys.e, held: heldKeys.e });
  app.input.press('slash');
  draw();
  expect(commands.filter(({ keys }) => keys & key.slash)).toEqual([{ x: 0, z: 0, keys: key.slash, held: heldKeys.e }]);
  expect(commands.every(({ held }) => held === heldKeys.e)).toBe(true);
  app.input.setSkill('e', false);
  draw();
  expect(commands.at(-1)).toEqual({ x: 0, z: 0, keys: 0 });
});

it.each(['ordinary', 'precise', 'earlier dash', 'offline', 'duel'])('preserves the sampled path for %s', mode => {
  const { app, draw, frame, commands, blows } = controls(mode !== 'ordinary');
  if (mode === 'precise') app.input.precise = true;
  if (mode === 'earlier dash') app.input.press('dash');
  if (mode === 'offline') Object.assign(app.link, { ready: false });
  if (mode === 'duel') Object.assign(frame, { duel: { id: 'other' } });
  app.input.press('slash');
  expect(commands).toEqual([]);
  draw();
  expect(blows()).toHaveLength(1);
  if (mode === 'earlier dash') expect(blows()[0].keys).toBe(key.dash | key.slash);
});

it.each([true, false])('sends the start and release of a walk immediately only on preview (%s)', preview => {
  const { app, commands } = controls(preview);
  const loop = (at: number) => (app as unknown as { loop(now: number): void }).loop(at);
  loop(1000);
  commands.length = 0;
  app.input.setStick(1, 0);
  loop(1016);
  app.input.setStick(0, 0);
  loop(1032);
  expect(commands).toEqual(preview ? [{ x: 1, z: 0, keys: 0 }, { x: 0, z: 0, keys: 0 }] : []);
});
