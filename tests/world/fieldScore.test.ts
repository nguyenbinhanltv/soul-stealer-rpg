import { expect, it, vi } from 'vitest';
import { Soundscape } from '../../src/audio/Soundscape';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { FieldScore } from '../../src/world/fieldScore';
import { origin, places, offset } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';

function stage(preview = true) {
  const zone = new Zone('shore', 'sound', preview);
  const player = zone.join('listener', freshHero('An'), origin);
  const frame = new Interest().frame(zone, player, 0);
  const score = new FieldScore();
  const hear = (seconds: number) => score.read(frame, player, seconds);
  return { frame, player, hear, score };
}

it('keeps ordinary regions silent, including the first frame after transferring out', () => {
  expect(stage(false).hear(0)).toBeUndefined();
  const { frame, hear } = stage();
  expect(hear(0)).toMatchObject({ biome: 'spring', mood: 'calm' });
  delete frame.areaPreview;
  expect(hear(3)).toBeUndefined();
  frame.areaPreview = true;
  frame.area = 'lake';
  frame.winter = true;
  expect(hear(5)).toMatchObject({ biome: 'winter', mood: 'calm' });
});

it('leaves space on a quiet road and lets the next fight break that rest', () => {
  const { frame, hear, player } = stage();
  expect(hear(0)?.mood).toBe('calm');
  expect(hear(74.99)?.mood).toBe('calm');
  expect(hear(75)).toBeUndefined();
  expect(hear(92.99)).toBeUndefined();
  expect(hear(93)?.mood).toBe('calm');
  expect(hear(168)).toBeUndefined();
  frame.combat = true;
  player.hp = 36;
  expect(hear(169)).toMatchObject({ mood: 'fight', faint: false });
  player.hp--;
  expect(hear(170)?.faint).toBe(true);
  frame.combat = false;
  expect(hear(171)).toBeUndefined();
  expect(hear(176.99)).toBeUndefined();
  expect(hear(177)?.mood).toBe('calm');
});

it('does not announce the gate to a distant hunter and leaves a beat clear at the threshold', () => {
  const { frame, hear, player } = stage();
  frame.gate.phase = 'fight';
  expect(hear(0)?.mood).toBe('calm');
  Object.assign(player, offset(places.gate, 0, 22));
  expect(hear(1)).toBeUndefined();
  expect(hear(1.99)).toBeUndefined();
  expect(hear(2)).toMatchObject({ mood: 'boss', lord: 'giant' });
  frame.gate.phase = 'rest';
  expect(hear(3)).toBeUndefined();
  expect(hear(20.99)).toBeUndefined();
  expect(hear(21)?.mood).toBe('calm');
});

it('follows the bell only for entrants, keeps the theme through phase two and rests on death', () => {
  const { frame, hear, player } = stage();
  frame.warden = { count: 1, joined: false, untouched: true, phase: 1 };
  expect(hear(1)?.mood).toBe('calm');
  frame.warden.joined = true;
  expect(hear(2)).toBeUndefined();
  expect(hear(3)).toMatchObject({ mood: 'boss', lord: 'warden', late: false });
  frame.warden.phase = 2;
  expect(hear(4)).toMatchObject({ mood: 'boss', lord: 'warden', late: true });
  frame.dead = 2;
  player.hp = 0;
  expect(hear(5)).toBeUndefined();
  frame.dead = 0;
  player.hp = player.max;
  delete frame.warden;
  expect(hear(8)).toBeUndefined();
  expect(hear(23)?.mood).toBe('calm');
});

it('restarts once on a new dungeon door, forgets an old session and stays quiet between fights', () => {
  const { frame, hear, score } = stage();
  frame.run = { kind: 'kiln', boss: 'Thợ giữ than', step: 0, hint: '', seconds: 130, marks: [], shield: false, alive: 1 };
  expect(hear(0)).toBeUndefined();
  expect(hear(1)?.mood).toBe('boss');
  frame.run.step++;
  expect(hear(2)).toBeUndefined();
  expect(hear(3)?.mood).toBe('boss');
  frame.run.alive = 0;
  expect(hear(4)).toBeUndefined();
  // A lord of the Tower brings the theme he has there, and its second part once he is roused.
  Object.assign(frame.run, { kind: 'dragon', alive: 1, lord: { strokes: [], roused: true } });
  expect(hear(5)).toBeUndefined();
  expect(hear(6)).toMatchObject({ mood: 'boss', lord: 'dragon', late: true });
  delete frame.run;
  score.reset();
  expect(hear(7)?.mood).toBe('calm');
});

it('can enter, unmute and resume play on a browser without Web Audio', async () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
  vi.stubGlobal('AudioContext', undefined);
  const sound = new Soundscape('full');
  try {
    await sound.prepare();
    sound.wake();
    sound.updateField(stage().hear(1), 0.5, false);
    sound.sleep(true);
    sound.setLevel('off');
    sound.sleep(false);
    sound.setLevel('full');
    sound.wake();
    expect(sound.level).toBe('full');
  } finally {
    sound.dispose();
    vi.unstubAllGlobals();
  }
});
