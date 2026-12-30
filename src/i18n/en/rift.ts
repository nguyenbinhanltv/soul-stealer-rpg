/** The rift of one minute in the open field: what the server says of it, and its bar. */
import { area } from '../phrase';

export default area({
  opens: 'A rift opens at {place} · 60 seconds',
  opensLake: 'A rift opens on the ice lake · 60 seconds',
  prize: 'Rift {n}/{all}',

  open: 'Rift · {n} s',
  bar: 'Until the next reward',
  next: 'Next: {prize}',
  foes: { one: '{n} more foe', other: '{n} more foes' },
  over: 'The rift has closed',
  won: { one: 'You got {n} reward', other: 'You got {n} rewards' },
  none: 'Help to fell a few foes in the next one for a share',
});
