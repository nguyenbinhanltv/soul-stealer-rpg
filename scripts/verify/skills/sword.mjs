/** What a swordsman does with his four skills, for world-skills.mjs: which press, what he needs for it, who stands there, and
 * the frames in which its shape has to be seen. Everything here also runs in a page. */
export const scenes = {
  thrust: { slot: 'q', foes: [['husk', -1.9, 0.5], ['husk', -3.4, 1.3]], frames: [3, 7, 10, 12, 14, 17, 20, 26, 36] },
  // With the switch `skills_still`: the moon that he opens, and how he shuts it.
  moon: { slot: 'q', stays: true, foes: [['husk', -3.6, 1.6], ['husk', -4.4, -0.6]], frames: [3, 8, 13, 16, 18, 21, 26, 40, 90] },
  moon_shut: { slot: 'q', of: 'moon', stays: true, again: 70, foes: [['husk', -3.6, 1.6], ['husk', -4.4, -0.6]], frames: [66, 72, 76, 80, 83, 85, 88, 92, 100] },
  wheel: { slot: 'r', needs: { heat: 100 }, foes: [['husk', 1.6, 2], ['husk', -2.2, 1.4], ['husk', 0.4, -2.6]], frames: [3, 11, 21, 32, 53, 74, 118, 122, 128], again: 116 },
  myriad: { slot: 'r', needs: { intent: 100 }, foes: [['brute', 0, 3.6], ['husk', 1.9, 4.6], ['husk', -2.1, 3]], frames: [6, 30, 47, 58, 66, 90, 126, 172, 196, 208, 214, 226], lasts: 300 },
  issen: { slot: 'f', open: true, foes: [['husk', -3.2, 1], ['husk', -1.6, 0.3]], frames: [-1, 3, 6, 8, 15, 22, 24, 27, 30, 34, 40, 50] },
};
/** All that he can do in one go, for what it costs: seconds after which each press comes, and what he needs is there just before. */
const presses = [[0.8, 'q'], [2, 'e'], [3, 'r'], [6, 'r'], [7, 'f'], [8.2, 'r']];
export const fight = {
  lasts: 13,
  script(t, { key, slotKeys }) {
    const now = ((t % 13) + 13) % 13,
      press = presses.find(([at]) => now >= at && now < at + 0.05);
    return { keys: (press ? slotKeys[press[1]] : 0) | (now < 8 ? key.slash : 0) };
  },
  feed(zone, p, t) {
    const now = ((t % 13) + 13) % 13,
      soon = (at) => now > at - 0.2 && now < at + 0.05;
    if (soon(3)) Object.assign(p.craft, { heat: 100, intent: 0 });
    if (soon(8.2)) p.craft.intent = 100;
    // Their blows have most likely broken it already, and then it holds for six seconds.
    if (soon(7) && ![...zone.mobs.values()].some((m) => zone.stances.open(m, zone.t)))
      for (const m of zone.mobs.values()) zone.stances.states.delete(m), zone.stances.wear(m, Infinity, false, zone.t);
    p.rests = {};
  },
};
