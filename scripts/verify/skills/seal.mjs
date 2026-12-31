/** What a master of seals does with her circles, for world-skills.mjs: which press, what she needs for it, who stands there, and the
 * frames in which its shape has to be seen. Everything here also runs in a page. */
export const scenes = {
  inscribe: { slot: 'e', foes: [['husk', 3.6, 2.2], ['husk', 4.9, 0.6]], frames: [4, 10, 16, 22, 26, 32, 40, 60, 86] },
  shift: { slot: 'q', first: 60, foes: [['husk', 4.2, 2.4], ['husk', -4.6, 2.8]], frames: [3, 5, 7, 9, 11, 14, 17, 19, 22, 27, 34, 46] },
  // With the switch `skills_still`: a star by itself, and one with a circle next to it.
  star: { slot: 'q', stays: true, foes: [['husk', 4.2, 2.4], ['husk', 4.6, -0.8]], frames: [4, 10, 15, 18, 20, 24, 30, 60, 120] },
  star_line: { slot: 'q', of: 'star', stays: true, first: 60, foes: [['husk', 4.2, 2.4], ['husk', 2.2, 3.4]], frames: [18, 24, 36, 42, 48, 60, 72, 84, 96] },
  grand: { slot: 'r', first: 60, needs: { charge: 100 }, foes: [['husk', 3.6, 2.4], ['husk', 6.6, 0.6], ['husk', 2.4, 5]], frames: [4, 10, 16, 22, 26, 30, 32, 34, 37, 42, 52, 66] },
  unseal: { slot: 'f', first: 60, foes: [['husk', 3.8, 2.2], ['husk', 5, 0.6]], frames: [3, 7, 9, 12, 14, 16, 18, 21, 26] },
};
// And what the other two make of a circle that is five metres wide.
const wide = { first: 170, after: [[100, 'r']], needs: { charge: 100 } };
Object.assign(scenes, {
  shift_wide: { ...scenes.shift, ...wide, of: 'shift' },
  unseal_wide: { ...scenes.unseal, ...wide, of: 'unseal' },
});
/** All that she can do in one go, for what it costs: seconds after which each press comes, and what she needs is there just before. */
const presses = [[0.4, 'e'], [1.3, 'q'], [2.4, 'r'], [4, 'q'], [5, 'f'], [5.8, 'e'], [7, 'f'], [7.8, 'e'], [9, 'r'], [11, 'f']];
export const fight = {
  lasts: 13,
  script(t, { key, slotKeys }) {
    const now = ((t % 13) + 13) % 13,
      press = presses.find(([at]) => now >= at && now < at + 0.05);
    return { keys: (press ? slotKeys[press[1]] : 0) | (now < 9 || now > 11.9 ? key.slash : 0) };
  },
  feed(zone, p, t) {
    p.craft.charge = 100;
    p.cast = 0;
    p.rests = {};
  },
};
