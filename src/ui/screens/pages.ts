/** What the Record of Ten Thousand Souls has to say about each foe. */
import type { Bane, EnemyKind } from '../../game/types';

export interface Page {
  name: string;
  meaning: string;
  /** Where it comes from. */
  tale: string;
  /** What it does, and what to do about it. */
  advice: string;
}

export const PAGES: Record<EnemyKind, Page> = {
  husk: {
    name: 'Thủy Thi',
    meaning: 'Drowned husk',
    tale: 'The pond has kept them for so long that they have forgotten their names. They have not forgotten that they are hungry.',
    advice: 'It rakes whatever stands in front of it. One is slow. Five are not.',
  },
  wisp: {
    name: 'Ma Trơi',
    meaning: 'Lantern wisp',
    tale: 'A paper lantern, set on the water for the dead. One of them moved in.',
    advice: 'It keeps away from you and spits slow fire. Slash as the fire reaches you, and it flies back.',
  },
  kasa: {
    name: 'Ô Quỷ',
    meaning: 'Paper umbrella',
    tale: 'Left out in the rain for a hundred years, until it learned to hop home by itself.',
    advice: 'It skims along the glowing strip like a spinning blade. Stand in front of a stone lantern, step aside, and it reels.',
  },
  brute: {
    name: 'Thạch Quỷ',
    meaning: 'Stone brute',
    tale: 'It guarded a temple once. The temple is gone, and nobody told it to stop.',
    advice: 'Its slam sends a ring over the water: dash through it. Once its stone has cracked, every blow goes deeper.',
  },
  gate: {
    name: 'Quỷ Môn',
    meaning: 'Ghost gate',
    tale: 'It stands wherever enough people have drowned, and it opens from the other side.',
    advice: 'Strike while its doors stand open. It keeps the souls of all it lets out, and gives them back when it falls.',
  },
  warden: {
    name: 'Thạch Đăng Vệ',
    meaning: 'Lantern warden',
    tale: 'The stone lanterns round the pond are its watch. It lights them for the seasons, never for the living.',
    advice: 'It cleaves twice, and leaps after whoever runs. When its lantern burns red it calls upon its season.',
  },
  toad: {
    name: 'Thiềm Thừ',
    meaning: 'Moon toad',
    tale: 'It fell from the moon with seven stars on its back, and still eats only what shines.',
    advice: 'It snatches loose souls and makes off with them. Fell it before it has digested them, and they come back with interest.',
  },
  spider: {
    name: 'Nhện Tinh',
    meaning: 'Silk spider',
    tale: 'She was a costume maker at a theatre that has gone under. The mask on her back is the last one she ever sewed on.',
    advice: 'Thunder swords stick in her webs. Slash one, and what it held flies at her. A breaker passes above it, and cracks her shell.',
  },
  mada: {
    name: 'Ma Da',
    meaning: 'Water ghost',
    tale: 'Whoever drowns here may only leave once somebody else takes the place.',
    advice: 'Under water no blade reaches it. When it has you by the legs, dash: you tear free, and it comes up with you.',
  },
  rival: {
    name: 'Tâm Ma',
    meaning: 'Your own reflection',
    tale: 'It has watched you from below in every fight, and it has learned.',
    advice: 'It cuts in threes and calls its blades home through your back. After every attack it stands open.',
  },
  dragon: {
    name: 'Giao Long',
    meaning: 'Flood dragon',
    tale: 'It was a carp once. It is still waiting for the flood that will carry it to the sea.',
    advice: 'Nothing touches it under water. When it calls the flood, look for the gap in every wall.',
  },
  giant: {
    name: 'Vạn Cốt',
    meaning: 'Ten thousand bones',
    tale: 'One general wins his name, ten thousand bones whiten the field. Nobody came to bury them, so they got up together.',
    advice: 'His ribs turn every blade. Strike the hand he has brought down, or the head. When bones close round you, run for the gap.',
  },
  fox: {
    name: 'Cửu Vĩ Hồ',
    meaning: 'Nine-tailed fox',
    tale: 'They dug a lake to drown her cave. She had a thousand years to learn what water can do, and what it cannot hide.',
    advice: 'Every tail is a ninth of her life. When the mist sets her round you many times over, strike the one the pond reflects.',
  },
};

const THINGS: Partial<Record<Bane, string>> = { core: 'Bursting core', sky: 'Lightning', bamboo: 'Falling bamboo', ferry: 'The ferryman', army: 'Ghost soldiers' };

/** Whatever can hurt him, in a word or two. */
export const nameOf = (bane: Bane): string => THINGS[bane] ?? PAGES[bane as EnemyKind].meaning;
