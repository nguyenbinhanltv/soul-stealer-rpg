/** Words that every mode has a use for. */
import { area } from '../phrase';

export default area({
  settings: 'Settings',
  language: 'Language',
  sound: 'Sound',
  soundKey: 'Sound (M)',
  back: 'Back',
  // On a gamepad. Whatever else is on it has the name its maker gave it.
  stick: 'Left stick',
  // A number, a day and a week by themselves, as the language writes them
  number: '{n}',
  day: '{day}',
  week: '{week}',
  // What stands before the tenths
  point: '.',
});
