/** Moments for map-gfx.mjs that nobody has chosen: spots on the trails of every season of the open world, the Tower in every season, and the
 * floor of the arena, all of them drawn by lot. Pictures of two builds at the same moments go before judges who do not know which is which.
 *   node scripts/verify/map-spots.mjs --lot 22 --out artifacts/gfx/spots-22.json [--each 3] [--only ow-spring,tower]
 * `--behind`: close to the nearest tree, where its crown stands between the camera and the hero, or a foe. `--beside`: where it does not, and
 * is seen whole.
 * The name of a moment is `<kind>.<number>`, and a kind of moment may not lose. A new lot gives new spots. */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { move, ringCenter, stones, trails } from '../../src/world/shore.ts';

const { values } = parseArgs({ options: { lot: { type: 'string', default: '1' }, out: { type: 'string' }, each: { type: 'string', default: '3' }, only: { type: 'string', default: '' }, behind: { type: 'boolean' }, beside: { type: 'boolean' } } });
let state = Number(values.lot) * 7919;
// Mulberry32. A plain linear one put the spots of the arena all into one corner, because each number told the next.
const chance = () => {
  let t = (state = (state + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + (b - a) * chance();
const each = Number(values.each);
const seed = () => 1000 + Math.floor(chance() * 1e6);

/** The same borders as in src/render/season.ts, which Node cannot read by itself, and some metres off them: a season is judged by itself. */
const seasonOf = (p) => (p.x < -34 ? 'summer' : p.x < -22 ? null : p.z < 14 ? 'autumn' : p.z > 26 ? 'spring' : null);
/** Somewhere along the trails, up to some steps beside them, as those who travel stand. */
function onTrail(area) {
  const ways = trails(area, true).flatMap((way) => way.slice(1).map((to, i) => [way[i], to]));
  const lengths = ways.map(([a, b]) => Math.hypot(a.x - b.x, a.z - b.z));
  let far = chance() * lengths.reduce((a, b) => a + b, 0), i = 0;
  while (far > lengths[i]) far -= lengths[i++];
  const [a, b] = ways[i], t = far / lengths[i];
  const p = { x: a.x + (b.x - a.x) * t + between(-5, 5), z: a.z + (b.z - a.z) * t + between(-5, 5) };
  const moved = { ...p };
  move(moved, 0, 0, 0, area, true);
  return Math.hypot(moved.x - p.x, moved.z - p.z) > 0.01 ? onTrail(area) : p;
}
const apart = (p, others, d) => others.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > d);
const world = {}, tower = {};
for (const season of ['spring', 'summer', 'autumn', 'winter']) {
  const area = season === 'winter' ? 'lake' : 'shore';
  const found = [];
  for (let tries = 0; found.length < each && tries < 4000; tries++) {
    const p = onTrail(area);
    if ((area === 'shore' ? seasonOf(p) === season : true) && apart(p, [...stones, ...found.map((f) => f.at)], 9)) {
      const k = found.length;
      // One of them in peace, one among foes, and one with the signs of their blows on the ground.
      found.push({ area, winter: season === 'winter', at: p, foes: k % 3 > 0, warn: k % 3 === 2, seed: seed(), ...(values.behind && { behind: { x: between(-2.4, 2.4), z: k % 3 === 2 ? between(-1.5, 1) : between(0.5, 6) } }), ...(values.beside && { behind: { x: (chance() < 0.5 ? -1 : 1) * between(5.5, 7), z: between(-3, 1) } }) });
    }
  }
  found.forEach((f, k) => (world[`ow-${season}.${k + 1}`] = f));
}
['spring', 'summer', 'autumn', 'winter'].forEach((season) => {
  for (let k = 0; k < Math.max(1, each - 1); k++) {
    const turn = between(0, 2 * Math.PI), far = between(0, 5.5);
    tower[`tower-${season}.${k + 1}`] = { season, at: [far * Math.sin(turn), far * Math.cos(turn)], fight: k % 2 === 1, seed: seed() };
  }
});
for (let k = 0; k < each + 1; k++) {
  const turn = between(0, 2 * Math.PI), far = between(0, 7);
  world[`arena.${k + 1}`] = { area: 'lake', winter: true, arena: true, blows: k % 2 === 1, at: { x: ringCenter.x - 2.5 + far * Math.sin(turn), z: ringCenter.z + far * Math.cos(turn) }, seed: seed() };
}
const only = values.only.split(',').filter(Boolean);
const kept = (all) => Object.fromEntries(Object.entries(all).filter(([name]) => !only.length || only.some((part) => name.startsWith(part))));
const moments = { tower: kept(tower), world: kept(world) };
writeFileSync(values.out, JSON.stringify(moments, null, 1));
console.log(Object.entries({ ...moments.tower, ...moments.world }).map(([name, { at }]) => `${name} ${(at.length ? at : [at.x, at.z]).map((n) => n.toFixed(1))}`).join('\n'));
