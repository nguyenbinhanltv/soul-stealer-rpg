/** Where the wick of the first chapter went: small lights beside the steps towards the bridge, or the ferry lamp hung
 * from the handle thợ Lâm forged. Seen by the one who chose, and nobody bumps into them. */
import { pt } from '../world/shore';
import { ball, Model, type Spot } from './worldModel';

const timber = 0x4b2f29,
  dark = 0x241e27,
  clay = 0x7a4a34,
  iron = 0xa7adb5;
/** Both on one spot of the water east of the stepping stones, clear of the stele and of the roads. */
export const wickAt = pt(1.75, 71.7);
/** From there to each of the lights, further and further from the dock. */
export const wickRow = [0, -1.75, -3.5];
/** The top of the lamp that hangs from the handle. */
export const hook: Spot = [-0.05, 1.24, 0.06];

/** Three stakes with a bowl of oil each. The flames are a mesh of their own, since they glow. */
export function lightsOf() {
  const stakes = new Model(),
    flames = new Model();
  for (const [i, z] of wickRow.entries()) {
    const high = 0.5 - 0.03 * i,
      at: Spot = [0.04 * (i % 2), high, z];
    stakes.rod(timber, [0, -0.35, z], at, 0.03, 0.022);
    stakes.turned(clay, [[0.03, -0.02], [0.105, 0.05], [0.118, 0.075], [0.09, 0.07], [0.02, 0.045]], 1.25, at);
    flames.turned(iron, [[0.01, 0.05], [0.042, 0.1], [0.032, 0.16], [0.012, 0.23], [0, 0.27]], 1.25, at);
  }
  return { stakes: stakes.build(), flames: flames.build() };
}
/** A post with an arm, and the new handle from the arm to both sides of the lamp. */
export function handleOf() {
  const m = new Model(),
    [x, y, z] = hook,
    r = 0.2,
    low = y - 0.08;
  m.rod(timber, [0.34, -0.35, 0], [0.32, 1.68, 0], 0.045, 0.036);
  m.rod(timber, [0.42, 1.56, 0], [-0.14, 1.6, z], 0.032, 0.026);
  m.rod(timber, [0.33, 1.28, 0], [0.12, 1.57, 0.03], 0.02);
  m.rod(dark, [x, 1.6, z], [x, y + 0.28, z], 0.013);
  // Bright where everything round it is old: it came out of the forge this morning.
  const bow = (k: number): Spot => {
    const a = (k * Math.PI) / 8;
    return [x - r * Math.cos(a), low + 0.36 * Math.sin(a), z];
  };
  for (let k = 0; k < 8; k++) m.rod(iron, bow(k), bow(k + 1), 0.021);
  for (const side of [-1, 1]) {
    m.put(ball, iron, [x + side * r, low, z], 0.038);
    m.rod(iron, [x + side * r, low, z], [x + side * 0.07, low - 0.07, z], 0.017);
  }
  return m.build();
}
