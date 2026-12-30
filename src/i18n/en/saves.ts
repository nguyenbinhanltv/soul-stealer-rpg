/** What he has reached in the tower, on this device and on his account: both sides, what they come to, and the way back. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  title: 'Tower progress',

  // On the way there, in the menu and in the lobby
  toOffer: 'What is on this device is not on your account yet',
  toChoose: 'More builds than there is room for. Choose which ones stay',
  toKept: 'On your account, and on every device you sign in on',
  toAway: 'Your account is out of reach. Nothing is lost',
  toHeld: 'Your account takes nothing at the moment. Nothing is lost',
  toFull: 'This browser is out of room. Nothing is lost',
  lobbyOffer: 'Add your Tower progress',
  lobbyChoose: 'Choose which builds stay',
  lobbyFull: 'No room for Tower progress',

  // Both sides
  both: 'There is Tower progress on this device and on your account. Together, the better of each counts, and nothing is lost.',
  first: 'Your account has no Tower progress yet. Put there what is on this device, and you have it wherever you sign in.',
  other: 'What is on this device belongs to another account that was signed in here before, and is safe there. You can go on with this account alone, or copy the other progress into it.',
  here: 'This device',
  there: 'Account',
  after: 'Together',
  aside: 'Put aside',
  nothing: 'none',

  proven: 'Verified run',
  ofCalling: '{what}, {name}',
  reach: '{points} points, {time}',
  expedition: 'Viễn Chinh Tứ Quý',
  classic: 'Thập Quan',
  attrition: 'Thập Quan, no healing',
  glass: 'Thập Quan, glass',
  school: `${names.school} XP`,
  schoolFloor: `Farthest in the ${names.school}`,
  builds: 'Saved builds',
  presets: `${names.school} presets`,
  daysPlayed: 'Days played',
  medals: 'Weekly seals',

  unproven: 'The farthest run is your own record. The leaderboard has not verified it.',
  numbered: 'Builds that share a name get a number: {names}',
  roomy: 'Together there are more builds than a device has room for. The account keeps them until you choose.',
  apart: `Coins, items, stats and position are those of the ${names.world}. They stay as they are.`,
  settings: 'Language, keys and accessibility go with your account, and the newest choice counts. Graphics and volume stay with each device.',
  undoable: 'You can take this back for {days} days.',
  onlyText: 'If you use the account alone, what is on this device is put aside on this page. You can add it at any time.',
  laterText: 'Your Tower progress does not change until you choose. This page is always in the menu.',

  join: 'Bring both together',
  put: 'Put it on my account',
  copy: 'Copy it here too',
  only: 'Use the account alone',
  later: 'Not now',

  // What stands in the way
  away: 'Your account is out of reach. Nothing is lost: everything stays on this device, and the two are compared again once there is a connection.',
  held: 'Your account takes nothing at the moment, because it was just recovered or is waiting to be deleted. Nothing is lost: everything stays on this device. Open your account in the lobby to see what to do.',
  full: 'This browser has no room for what your account holds. Nothing is lost, and everything here is as it was. Free some storage in the browser, then try again.',
  off: 'Nobody is signed in. Your Tower progress is on this device only.',
  duringRun: 'You can decide here once this run is over.',

  // Once they are one
  kept: 'Your Tower progress is on your account. You have it wherever you sign in.',
  joined: 'Done, it has been added.',
  alone: 'Done. What was on this device is put aside below.',
  aloneHere: 'Done. The other progress is still safe on its own account.',
  ash: `Verified runs bring ${names.ash} to your ${names.world} character. Today it is {paid} of {most}, together with the ${names.arena}. The ${names.daily} brings none.`,
  ashNobody: `Once you have an ${names.world} character, verified runs bring it ${names.ash}. The ${names.daily} brings none.`,

  // More builds than there is room for
  choose: 'Choose which builds stay',
  choosePresets: `Choose which ${names.school} presets stay`,
  chooseText: 'A device has no room for all of them. What you do not choose is deleted from your account as well.',
  waiting: { one: 'Your account is full, so {n} of these is on this device only.', other: 'Your account is full, so {n} of these are on this device only.' },
  chosen: '{now} of {room} chosen',
  noSkills: 'no skills',
  keep: { one: 'Keep this one', other: 'Keep these {n}' },
  dropAsk: { one: '{n} will be deleted on every device. This cannot be taken back.', other: '{n} will be deleted on every device. This cannot be taken back.' },
  drop: 'Delete the others',
  goBack: 'Back',
  chose: 'Done. Only the ones you chose are left.',

  // What was brought, and the way back
  imports: 'What you have added',
  addedAt: 'Added at {at}',
  until: 'You can take it back until {day}.',
  lastFirst: 'You can take this back once the one after it is taken back.',
  undo: 'Take it back',
  undoAsk: 'Your account goes back to how it was before this was added.',
  undoLater: 'What you have reached since then goes too, except for verified runs.',
  undone: 'Taken back. Your account is as it was before.',
  changed: 'Something new has come in, so nothing was taken back. Have another look, then decide.',
  guestText: 'This was on this device before you signed in, and is not on your account. You can still add it.',
  add: 'Add it to my account',

  // What a run has brought
  brought: `+{ash} ${names.ash} for your ${names.world} character. Today it is {paid} of {most}.`,
  dayFull: `No ${names.ash} for this run. You already have all {most} for today.`,
  nobody: `With an ${names.world} character, verified runs bring ${names.ash}. Make one within seven days, and this run can still bring some.`,

  // The character of the open world, where it only shows
  character: `Your ${names.world} character`,
  standard: `Counts in the ${names.world} and the ${names.arena}. The Tower has standard power.`,
  coins: 'Coins',
});
