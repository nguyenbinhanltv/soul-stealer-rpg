/** What a fist fighter does with his skills, for world-skills.mjs: which press, what he needs for it, who stands there, and the
 * frames in which its shape has to be seen. Everything here also runs in a page. */
const link = (by, family) => ({ link: { by, until: 1e9, family } });
export const scenes = {
  rush: { slot: 'q', foes: [['husk', 0.6, 3.2], ['husk', -0.9, 4]], frames: [2, 5, 9, 12, 14, 18, 22, 25, 30] },
  // With the switch `skills_still`.
  thunder: { slot: 'q', stays: true, foes: [['husk', 0.6, 3.2], ['husk', -0.9, 4]], frames: [3, 8, 12, 14, 17, 24, 34, 42, 48, 52, 55, 62] },
  ward: { slot: 'e', foes: [['husk', -1.5, 1.2], ['husk', -0.4, 2]], frames: [2, 6, 9, 12, 24, 32, 35, 46, 60], struck: [30, 56] },
  ward_out: { slot: 'e', foes: [['husk', -1.5, 1.2], ['husk', -0.4, 2]], frames: [2, 6, 8, 10, 12, 15, 18, 22, 26], struck: [14, 28, 42] },
  quake: { slot: 'r', needs: { blows: 100 }, foes: [['husk', 1.3, 1.5], ['husk', -1.9, 0.6], ['husk', 0.4, -2.4]], frames: [4, 10, 18, 23, 26, 29, 34, 57, 84, 101, 113, 116, 119, 126, 140], lasts: 150 },
  chain_thrust: { slot: 'f', needs: link('rush', 'pierce'), foes: [['husk', -1.7, 0.4], ['husk', -3.3, 0.9]], frames: [4, 11, 14, 19, 22, 27, 29, 33, 40] },
  chain_push: { slot: 'f', needs: link('ward_out', 'crush'), foes: [['husk', -1.8, 0.2], ['husk', -1.6, 1.9]], frames: [4, 11, 14, 19, 22, 27, 29, 33, 40] },
  chain_whirl: { slot: 'f', needs: link('quake', 'slash'), foes: [['husk', 1.3, 1.5], ['husk', -1.9, 0.6], ['husk', 0.4, -2.2]], frames: [4, 11, 14, 19, 22, 27, 29, 33, 40] },
};
/** All that he can do in one go, for what it costs: seconds after which each press comes, and what he needs is there just before. */
const presses = [[0.6, 'q'], [1.3, 'f'], [2.2, 'e'], [3.4, 'e'], [4.1, 'f'], [5, 'r'], [6.1, 'f'], [7.6, 'e'], [8.8, 'e'], [9.4, 'r'], [10.5, 'q'], [11.3, 'f']];
export const fight = {
  lasts: 13,
  script(t, { key, slotKeys }) {
    const now = ((t % 13) + 13) % 13,
      press = presses.find(([at]) => now >= at && now < at + 0.05);
    return { keys: (press ? slotKeys[press[1]] : 0) | (now < 5 || now > 11.9 ? key.slash : 0) };
  },
  feed(zone, p, t) {
    const now = ((t % 13) + 13) % 13,
      { craft } = p,
      last = presses.findLast(([at]) => now > at - 0.2);
    if (last?.[1] === 'r') craft.blows = 100;
    // What he has hit with last is there, whether the enemies stood in the way or not.
    if (last?.[1] === 'f') craft.link ??= link(['rush', 'ward_out', 'quake'][Math.floor(now / 2) % 3], 'crush').link;
    if (craft.ward && craft.ward.notches < 2 && zone.t - craft.ward.began > 20) craft.ward.notches = 2;
    p.rests = {};
  },
};
