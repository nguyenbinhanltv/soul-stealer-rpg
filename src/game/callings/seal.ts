/** Trận sư, the master of seals: a long brush, and a circle that strikes for her. */
import { DIPPER, SLASH, TICK } from '../config';
import { bears, breakOff, close, deepen, forsake, freshSeal, glide, goOn, haste, inward, isRooted, landStroke, pass, standFast, tend, tryGrand, tryInscribe, tryShift, tryUnseal, unseal, widen } from '../seal';
import { SEAL } from '../sealTable';
import type { Blow, Calling } from './calling';

const { blow, crit, health, speed, strength } = SEAL;
/** A stroke goes straight ahead, and only the first one in its way feels it. */
const stroke = (combo: 0 | 1 | 2): Blow => ({
  lasts: blow.lasts[combo] * TICK,
  lands: blow.lands[combo] / blow.lasts[combo],
  reach: blow.starts,
  range: blow.reach,
  halfAngle: 0,
  halfWidth: blow.half,
  bursts: 0,
  damage: SLASH.comboMul[combo],
  push: 1.6,
  stagger: 0,
  poise: 0,
  sure: false,
  lifts: false,
  stride: 0,
  turns: { range: blow.turns, halfAngle: 1.2 },
});
/** The third one. On the way in it goes through the whole line, on the way out it bursts around whoever it meets, and to the side it throws him up. */
const third = { ...stroke(2), push: 4, stagger: 0.25, poise: 3 };
const forms = {
  fall: { ...third, damage: 1.9 },
  thrust: { ...third, range: blow.narrow, bursts: undefined, damage: 1.5 },
  whirl: { ...third, bursts: blow.burst, damage: 1.3, push: 5.5, stagger: 0.3 },
  rise: { ...third, damage: 1.5, push: 1.6, lifts: true },
};
const none = () => false;

export const seal: Calling = {
  id: 'seal',
  health,
  speed,
  strength,
  crit,
  blows: [stroke(0), stroke(1), third],
  forms,
  meets: landStroke,
  hears: standFast,
  far: true,
  keys: {
    /** Di Trận. */
    q: { heed: tryShift, carry: (w) => (glide(w) ? 'through' : null), arrive: pass },
    /** Bày Trận. */
    e: { heed: tryInscribe, strike: close, goOn },
    /** Đại Trận. Her clocks run on here, because nobody is asked before R. */
    r: {
      heed(w, input) {
        tend(w);
        tryGrand(w, input);
      },
      strike: widen,
    },
    /** Khai Trận. */
    f: { heed: tryUnseal, strike: unseal },
  },
  blades: false,
  // Nothing turns a blow aside for her. She is somewhere else when it lands: see Di Trận.
  shield: { isUp: none, takes: () => {}, stopsFoe: none, stops: none },
  begins(w) {
    w.state.seal = freshSeal();
  },
  isRooted,
  haste,
  breaks: breakOff,
  bears,
  falls: forsake,
  souls: { spend: deepen, power: inward },
  gifts: ['gale', 'thunder', 'gather', 'eye', 'mirror', 'ember', 'lotus', 'bones'],
  posture: { answered: {}, fire: DIPPER.poise },
};
