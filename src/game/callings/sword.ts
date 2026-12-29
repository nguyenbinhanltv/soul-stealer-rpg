/** Kiếm Sĩ, the swordsman: the katana, and the blades that fly for him. */
import { spendGauge } from '../arsenal';
import { BLESSING_ORDER, DIPPER, FORMS, IAIDO, PARRY, PLAYER, SLASH } from '../config';
import { loose } from '../crescent';
import { isFlashing, landIssen, pass, tryIssen } from '../issen';
import { heedCall, isCalling, updateMyriad } from '../myriad';
import { resonanceOf } from '../progression';
import { breakThrust, isPiercing, isThrusting, pierce, runThrough, tryThrust } from '../thrust';
import type { CutForm } from '../types';
import { updateBlades } from '../volley';
import type { Blow, Calling } from './calling';

const cut = (combo: 0 | 1 | 2): Blow => ({
  lasts: SLASH.duration[combo],
  lands: SLASH.hitAt,
  reach: SLASH.triggerRange,
  range: SLASH.range,
  halfAngle: SLASH.halfAngle,
  halfWidth: 0,
  damage: SLASH.comboMul[combo],
  /** For something as light as a husk. */
  push: 2.4,
  stagger: 0,
  poise: 0,
  sure: false,
  lifts: false,
  stride: 0,
  turns: SLASH,
});
/** Tam Thức. Only the one that goes all the way round him turns fire all the way round. */
const form = (id: CutForm): Blow => ({ ...cut(2), ...FORMS[id], lifts: id === 'rise', turns: id === 'whirl' ? FORMS.whirl : SLASH });
const forms = { fall: form('fall'), thrust: form('thrust'), whirl: form('whirl'), rise: form('rise') };

export const sword: Calling = {
  id: 'sword',
  health: PLAYER.maxHp,
  speed: PLAYER.speed,
  strength: SLASH.damage,
  crit: { chance: SLASH.critChance, harm: SLASH.critMul },
  blows: [cut(0), cut(1), forms.fall],
  forms,
  /** Cư Hợp. */
  drawn: {
    ...cut(0),
    lasts: IAIDO.lasts,
    lands: IAIDO.hitAt,
    reach: IAIDO.trigger,
    range: IAIDO.range,
    halfAngle: IAIDO.halfAngle,
    damage: IAIDO.damage,
    push: IAIDO.push,
    stagger: IAIDO.stagger,
    poise: IAIDO.poise,
    sure: true,
    turns: IAIDO,
  },
  /** Phệ Hồn Trảm, if the edge is full. */
  ends: loose,
  keys: {
    /** Xuyên Vân. */
    q: {
      heed: tryThrust,
      carry(w) {
        const { player } = w.state;
        if (player.action !== 'thrust') return null;
        pierce(w);
        return isPiercing(player) ? 'through' : 'round';
      },
      arrive: runThrough,
    },
    /** Phi Kiếm. The wheel of R is made of the same blades, so it turns here. */
    e: { goOn: updateBlades },
    /** Kiếm Luân, and Vạn Kiếm Quy Tông once his intent is full. */
    r: { heed: (w, { myriad }) => heedCall(w, myriad), goOn: updateMyriad },
    /** Nhất Thiểm. It has no key on the tape: a dash at somebody who reels becomes it. */
    f: {
      dash: tryIssen,
      strike(w) {
        if (w.state.player.action === 'issen') landIssen(w);
      },
      carry(w) {
        const { player } = w.state;
        if (!isFlashing(player)) return null;
        pass(player);
        return 'cuts';
      },
    },
  },
  blades: true,
  isRooted: (w) => isFlashing(w.state.player) || isThrusting(w.state.player) || isCalling(w),
  breaks: (w) => breakThrust(w.state.player),
  souls: { spend: spendGauge, power: resonanceOf },
  gifts: BLESSING_ORDER,
  posture: { answered: PARRY.poise, fire: DIPPER.poise },
};
