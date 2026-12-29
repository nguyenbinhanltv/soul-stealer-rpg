/** What a swordsman does with his four skills, for world-skills.mjs: which press, what he needs for it, who stands there, and
 * the frames in which its shape has to be seen. Everything here also runs in a page. */
export const scenes = {
  thrust: { slot: 'q', foes: [['husk', -1.9, 0.5], ['husk', -3.4, 1.3]], frames: [3, 7, 10, 12, 14, 17, 20, 26, 36] },
  wheel: { slot: 'r', needs: { heat: 100 }, foes: [['husk', 1.6, 2], ['husk', -2.2, 1.4], ['husk', 0.4, -2.6]], frames: [3, 11, 21, 32, 53, 74, 118, 122, 128], again: 116 },
  myriad: { slot: 'r', needs: { intent: 100 }, foes: [['brute', 0, 3.6], ['husk', 1.9, 4.6], ['husk', -2.1, 3]], frames: [6, 30, 47, 58, 66, 90, 126, 172, 196, 208, 214, 226], lasts: 300 },
  issen: { slot: 'f', open: true, foes: [['husk', -3.2, 1], ['husk', -1.6, 0.3]], frames: [-1, 3, 6, 8, 15, 22, 24, 27, 30, 34, 40, 50] },
};
