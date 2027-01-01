/**
 * What English says otherwise with the pages of the hub: names and plain words where the title and the screens around it
 * show the words of the rules, and the lobby where they speak of the title. Vietnamese has only ever had these. When the
 * desktop build has the pages too, each line takes the place of the one it stands for, and this file goes.
 */
import { linesLike } from '../phrase';
import foes from './foes';
import gifts from './gifts';
import names from './glossary';
import practice from './practice';
import type record from './record';
import type run from './run';
import type school from './school';
import type short from './short';
import tales from './tales';
import type world from './world';

export default {
  short: linesLike<typeof short>()({
    slash: names.moonSabre,
    pierce: names.thunderSword,
    crush: names.mountainBreaker,
    standard: 'No extra blade',

    peacock: practice.peacock,
    bell: practice.bell,
    geese: practice.geese,

    gale: `Phong Bộ (${gifts.gale})`,
    thunder: `Lôi Ấn (${gifts.thunder})`,
    moons: `Tam Nguyệt (${gifts.moons})`,
    mirror: `Minh Kính (${gifts.mirror})`,
    ember: `Hồn Hỏa (${gifts.ember})`,
    lotus: `Huyết Liên (${gifts.lotus})`,
    swords: `Ngự Kiếm (${gifts.swords})`,
    bones: `Thiết Cốt (${gifts.bones})`,
    aftershock: `Dư Chấn (${gifts.aftershock})`,
    twinforce: `Hồi Kình (${gifts.twinforce})`,
    gather: `Tụ Linh (${gifts.gather})`,
    eye: `Trận Nhãn (${gifts.eye})`,
    storm: 'Phong Lôi (Wind and thunder)',
    moonlit: 'Nguyệt Kiếm (Moonlit blades)',
    tide: 'Thủy Hỏa (Water and fire)',
    mail: 'Liên Giáp (Lotus mail)',
    upheaval: 'Chấn Kình (Quaking force)',
    crossing: 'Song Trận (Twin circles)',

    husk: foes.husk,
    wisp: foes.wisp,
    kasa: foes.kasa,
    brute: foes.brute,
    gate: foes.gate,
    toad: foes.toad,
    spider: foes.spider,
    mada: foes.mada,
    warden: foes.warden,
    rival: foes.rival,
    dragon: foes.dragon,
    giant: foes.giant,
    fox: foes.fox,
    core: tales.core,
    sky: tales.sky,
    bamboo: tales.bamboo,
    ferry: tales.ferry,
    army: tales.army,

    cleave: practice.cleave,
    leap: practice.leap,
    barrage: practice.barrage,

    crowd: 'Foes',
    lords: 'Lords',
    field: 'The pond',
  }),
  run: linesLike<typeof run>()({
    wheel: 'blade wheel',
    myriad: 'ten thousand swords',
    formation: 'next formation',
    toggleAuto: 'auto attack on or off',
    cycleTarget: 'next target',
    thrust: 'Huyền Nguyệt (hanging moon)',
    still: 'perfect dodge',
    sameMoment: 'Rehearsal · unranked · repeat it to try the same moment again',
  }),
  record: linesLike<typeof record>()({
    opened: 'From now on you may set out with {arms}. Choose in the lobby.',
  }),
  school: linesLike<typeof school>()({
    earning: 'Earn 1 XP per kill, 2 per perfect defense and 5 extra per boss. Up to 100 XP per run, saved on defeat, retry or return to the lobby.',
  }),
  world: linesLike<typeof world>()({
    leave: 'Back to the lobby',
  }),
} as const;
