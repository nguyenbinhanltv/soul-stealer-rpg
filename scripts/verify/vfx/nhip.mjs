/** The eight moments of a skill that a judge sees, in frames after the key. The first two are the breath before it, the last two what is left. */
const usual = [4, 8, 12, 16, 22, 32, 48, 72];
/** The three plain blows with both branches. They land on frames 20, 44 and 68 in the open world, those of the fists on 16, 40 and 64, and in the Tower on 9, 30 to 32 and 54, those of the fists on 8, 29 and 50. */
const plain = (who, at) => Object.fromEntries(['cuts', 'narrow', 'wide'].map((play) => [who + play, at]));
const own = {
  ...plain('', [14, 20, 24, 44, 48, 68, 72, 84]), ...plain('fist:', [10, 16, 20, 40, 44, 64, 68, 80]),
  'sword:q': [10, 17, 22, 32, 60, 102, 110, 122], 'sword:wheel': [5, 12, 24, 50, 90, 116, 122, 132], 'sword:issen': [4, 9, 18, 24, 27, 32, 42, 60], 'sword:myriad': [8, 32, 60, 90, 172, 200, 214, 228], 'sword:cast': [3, 7, 11, 16, 22, 30, 40, 56],
  'fist:q': [8, 13, 16, 26, 44, 55, 58, 68], 'fist:quake': [8, 18, 25, 29, 40, 100, 117, 128], 'fist:ward': [9, 26, 44, 62, 84, 90, 95, 108], 'fist:thrust': [6, 11, 19, 27, 30, 34, 42, 60], 'fist:push': [6, 11, 19, 27, 30, 34, 42, 60], 'fist:whirl': [6, 11, 19, 27, 30, 34, 42, 60],
};
/** In the Tower the second press comes at another moment, and the flying swords take longer to leave. */
const tower = { ...['sword:', 'fist:', 'seal:'].reduce((all, who) => ({ ...all, ...plain(who, [5, 9, 13, 32, 36, 54, 58, 70]) }), {}), ...plain('fist:', [5, 9, 13, 29, 33, 50, 54, 66]), 'sword:q': [10, 17, 22, 32, 60, 90, 99, 111], 'sword:cast': [6, 14, 22, 26, 30, 36, 44, 60], 'sword:wheel': [5, 12, 24, 50, 90, 116, 122, 132], 'fist:ward': [9, 26, 44, 62, 118, 124, 129, 142] };
export const framesOf = (calling, play, mode) => (mode === 'thap' && tower[`${calling}:${play}`]) || usualOf(calling, play);
const usualOf = (calling, play) => own[`${calling}:${play}`] ?? own[play] ?? (calling === 'seal' ? (/^q|^q.*_f$/.test(play) ? [6, 12, 20, 28, 32, 40, 64, 96] : /^g.*_f$/.test(play) ? [8, 16, 26, 31, 35, 40, 54, 96] : /_f$/.test(play) ? [5, 9, 14, 17, 20, 26, 36, 60] : [8, 16, 24, 28, 34, 44, 84, 92]) : usual);
/** The same in the arena, in ticks after the key: every first blow lands there on the 50th, since the other one has to see it coming. */
const duel = {
  ...Object.fromEntries(['cut', 'punch', 'stroke'].map((play) => [play, [44, 50, 54, 110, 114, 170, 174, 186]])),
  moon: [30, 44, 50, 53, 66, 112, 123, 132], wheel: [30, 44, 50, 62, 86, 122, 150, 174], wheel_out: [100, 134, 140, 143, 146, 150, 158, 172], issen: [20, 36, 46, 54, 57, 60, 68, 84], thunder: [30, 46, 50, 56, 74, 90, 93, 104], ward: [10, 20, 40, 60, 76, 80, 84, 96], quake: [32, 42, 50, 54, 66, 126, 140, 148],
  chain_thrust: [30, 44, 50, 58, 66, 68, 74, 92], chain_push: [30, 44, 50, 58, 66, 68, 74, 92], chain_whirl: [30, 44, 50, 58, 66, 70, 76, 92], array: [12, 27, 38, 50, 53, 66, 110, 120], grand: [11, 20, 31, 40, 50, 53, 62, 84], unseal: [10, 20, 39, 50, 52, 56, 66, 88], star: [20, 34, 44, 50, 53, 62, 80, 110],
  // The sword is on its way from 36 on, and before the loop it only set off as it struck.
  flyblade: [26, 37, 41, 46, 50, 54, 62, 74],
};
export const duelFrames = (skill) => duel[skill] ?? [20, 36, 46, 50, 53, 58, 68, 84];
