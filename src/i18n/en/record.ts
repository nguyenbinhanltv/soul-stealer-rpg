/** Around the tales: the book of souls itself, the blades in it, and the duels that are fought from it. */
import { area } from '../phrase';

export default area({
  title: 'Record of ten thousand souls',
  found: '{title}, {now} of {all}',
  pages: 'Pages',
  unmet: 'Not met yet',
  unforged: '{blade}, not forged',
  marks: '{n} of 3 marks',

  heard: 'You have only heard of it. They say it comes from floor {floor} on.',
  service: 'Deal it the last stroke, and it serves you:',
  felled: 'Felled',
  undoneBy: 'Undone by',
  onlyYou: 'Nothing but you',
  bestDuel: 'Best duel',
  show: 'Show what it does',
  hold: 'Hold still',
  duel: 'Cross swords',

  undoes: 'Undoes',
  forge: 'Not forged yet. Two blades of tier {from} become one of tier {to}.',

  // What there is to be shown in a duel
  won: 'Won',
  swift: 'Within {seconds} seconds',
  unscathed: 'Unscathed',
  done: ', done',
  open: ', not yet',

  // The arms that those marks open
  opened: 'From now on you may set out with {arms}. Choose on the title.',
  ahead: { one: 'One more mark from duels, and you may set out with {arms}', other: '{n} more marks from duels, and you may set out with {arms}' },
});
