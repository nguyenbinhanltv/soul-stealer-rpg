/** Võ phu, the fist fighter: two fists, and the wind that their hits gather. */
import { DIPPER, FORMS, SLASH, TICK } from '../config';
import { bearBlow, bears, breakOff, burst, closeIn, deepen, follow, forsake, freshFist, goOn, halt, inward, isRooted, isStanding, layPalms, leap, meet, standFast, stopsBlow, stopsFoe, strikeGround, tend, tryChain, tryQuake, tryRush, tryWard } from '../fist';
import { ANSWERED, FIST } from '../fistTable';
import type { Blow, Calling } from './calling';

const { blow, crit, health, speed, strength } = FIST;
const punch = (combo: 0 | 1 | 2): Blow => ({
  lasts: blow.lasts[combo] * TICK,
  lands: blow.lands[combo] / blow.lasts[combo],
  reach: blow.starts,
  range: blow.reach,
  halfAngle: 1.2,
  halfWidth: 0,
  damage: SLASH.comboMul[combo],
  push: 2.4,
  stagger: 0,
  poise: 0,
  sure: false,
  lifts: false,
  stride: 0,
  turns: { range: blow.reach, halfAngle: 1.2 },
});
/** The third one, straight ahead, all round him on the way out, and from below to the side. */
const third = { ...punch(2), push: 5.5, poise: 3 };
const forms = {
  fall: third,
  thrust: { ...third, range: blow.narrow, halfAngle: 0, halfWidth: 0.6, damage: 1.6, push: 7.5, stagger: 0.25, stride: FORMS.thrust.stride },
  whirl: { ...third, range: blow.wide, halfAngle: 3.15, damage: 1.4, push: 6.5, stagger: 0.3, stride: -4, turns: { range: blow.wide, halfAngle: 3.15 } },
  rise: { ...third, damage: 1.5, push: 1.6, lifts: true },
};

export const fist: Calling = {
  id: 'fist',
  health,
  speed,
  strength,
  crit,
  blows: [punch(0), punch(1), third],
  forms,
  meets: meet,
  hears: standFast,
  keys: {
    /** Song Kình. */
    q: { heed: tryRush, strike: layPalms, carry: (w) => (leap(w) ? 'through' : null), arrive: halt },
    /** Hộ Thể. */
    e: { heed: tryWard, strike: burst },
    /** Địa Chấn. His clocks run on here, because nobody is asked before R. */
    r: {
      heed(w, input) {
        tend(w);
        tryQuake(w, input);
      },
      strike: strikeGround,
      goOn,
    },
    /** Liên Hoàn. */
    f: { heed: tryChain, strike: follow, carry: (w) => (closeIn(w) ? 'through' : null) },
  },
  blades: false,
  shield: { isUp: isStanding, takes: bearBlow, stopsFoe, stops: stopsBlow },
  begins(w) {
    w.state.fist = freshFist();
  },
  isRooted,
  breaks: breakOff,
  bears,
  falls: forsake,
  souls: { spend: deepen, power: inward },
  gifts: ['gale', 'thunder', 'aftershock', 'twinforce', 'mirror', 'ember', 'lotus', 'bones'],
  posture: { answered: ANSWERED, fire: DIPPER.poise },
};
