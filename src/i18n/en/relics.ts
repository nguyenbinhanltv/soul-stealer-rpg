/**
 * The robe, the jade and the souls of the five lords in the open world. The names and rules of the nine pieces are the
 * same in Vietnamese as in src/world/relics.ts, which the server says them from (tests/world/relics.test.ts).
 */
import { area } from '../phrase';

export default area({
  title: 'Robe and jade',
  robe: 'Robe',
  jade: 'Jade',

  leaf: 'Áo Lá Trúc (Bamboo Leaf Robe)',
  leafRule: 'Enemies in the field only notice you once you have struck.',
  cloud: 'Áo Mây Trôi (Drifting Cloud Robe)',
  cloudRule: 'After a perfect parry you can dash again at once.',
  ember: 'Áo Giữ Than (Coal Keeper Robe)',
  emberRule: 'While you have poise left, none of your blows can be interrupted.',
  shade: 'Áo Bóng Lò (Kiln Shade Robe)',
  shadeRule: 'You can dash twice in a row, then wait three times as long.',
  ferry: 'Áo Đưa Đò (Ferryman Robe)',
  ferryRule: 'In the open field, only one enemy at a time strikes at you.',
  drop: 'Ngọc Giọt Sương (Dewdrop Jade)',
  dropRule: 'After picking up a soul you can dash again at once.',
  calm: 'Ngọc Lặng (Still Jade)',
  calmRule: 'Tĩnh Thủy (Still Water) no longer runs out, but it only serves one blow.',
  twin: 'Ngọc Song Đăng (Twin Lantern Jade)',
  twinRule: 'For a second and a half after a perfect parry no other blow can touch you.',
  bell: 'Ngọc Vọng Chuông (Echoing Bell Jade)',
  bellRule: 'For two seconds after you are hurt, hitting whoever did it returns a third of that health.',

  none: 'Nothing',
  worn: 'In use',
  wear: 'Put on',
  off: 'Take off',
  setOf: 'Set {n}',

  first: 'First set',
  firstNote: 'Each of these four deeds lets you choose one piece. You can do them all alone.',
  picks: { one: 'You can choose {n} piece.', other: 'You can choose {n} pieces.' },
  pick: 'Choose',
  forest: 'Defeat {need} enemies in the bamboo by hand · {done}/{need}',
  gate: 'Break Quỷ Môn (Demon Gate), or guard its two lamps',
  clear: 'Clear {place}',
  done: 'Done',

  treasures: 'Treasures of the lords',
  treasuresNote: 'Each lord leaves one piece the first time you win, always the same one.',
  beat: 'Defeat {lord} · {place}',
  leaves: '{lord} left you this',

  souls: 'Souls of the lords',
  soulsNote: 'Each soul adds 1% health for good. Absorb it whenever you like.',
  soul: 'Soul of {lord}',
  absorb: 'Absorb',
  absorbed: 'Absorbed',
  count: '{n} of {all} absorbed',
  health: 'Maximum health {from}, now {to}',
  skip: 'Skip',

  forge: 'Go to the forge to change your robe or jade.',
  pin: 'Pin the forge',
  fighting: 'Leave the fight first.',
  preview: 'Forge · Preview',
  confirm: 'Confirm',
  lost: 'You lose',
  lostNothing: 'You lose nothing.',
  ifWorn: 'If you put it on in set {n}',
  without: 'No longer: {rule}',
  bound: 'Robes, jades and souls cannot be sold, sent, traded or melted.',
});
