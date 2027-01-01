/** What stands between a player and his fighter: the session, the account, the codes to get it back, the door of a
 * full region, and the order from the Tower. These come as whole sentences, for some of them stand on a page of their
 * own. */
import { area } from '../phrase';

export default area({
  // The session and the account
  sessionOver: 'Your session has run out. Please reload the page.',
  sessionEnded: 'Your session has run out.',
  sessionChanged: 'Your session has just changed. Please reload.',
  deviceOver: 'The session on this device has ended.',
  deviceGone: 'That device has no session any more.',
  hasFighter: 'This account has a fighter already.',
  hasFighterHere: 'There is a fighter on this device already.',
  noFighter: 'There is no fighter yet.',
  taken: 'This account has a fighter already. Please choose another account.',
  settling: 'This account has just been recovered, so this is locked for three days.',
  changedSignIn: 'Your account has just changed. Please sign in again.',
  changedReload: 'Your account has just changed. Please reload the page.',
  codesOld: 'These codes have run out or were just replaced. Please make new ones.',
  recoveredOther: 'This account has just recovered another one. Please choose another account.',
  guestChanged: 'The guest session has changed. Please sign in again.',
  guestNeedsCode: 'Make a recovery code for the guest before you change fighters.',

  // Signing in
  signInClosed: 'Signing in is not open yet.',
  signInMissing: 'Signing in is not set up on this server.',
  signInTooMany: 'Too many requests to sign in.',
  signInNotReady: 'The address for signing in is not ready yet.',
  signInVoid: 'This sign-in is no longer valid.',
  identityMissing: 'No identity was found.',
  signInDown: 'Signing in does not work just now. Your guest fighter still does.',
  signInDownCodes: 'Signing in does not work just now, so no codes could be made.',
  signInDownRecover: 'Signing in does not work just now. You can still use your code later.',
  signInDownErase: 'Signing in does not work just now, so nothing could be deleted.',
  confirmOver: 'The confirmation has run out. Please sign in again.',
  otherAccountErase: 'You chose another account. Nothing was deleted.',
  otherAccountCodes: 'You chose another account. The old codes still hold.',
  noCodeNeeded: 'This account needs no code. Choose Sign in to get it back.',

  // A new fighter and a code
  wrongInvite: 'This invitation code is wrong.',
  badName: 'A name takes 2 to 18 letters or digits.',
  codeUsed: 'This code was used, replaced or is wrong.',
  guestCodeUsed: 'This code was used, has run out or is wrong.',
  signOutFirst: 'Sign out before you use the code of a guest.',
  keepCodeFirst: 'Keep a recovery code before you sign out.',

  // Deleting a fighter
  leaving: 'This fighter is about to be deleted.',
  eraseLeaveGuild: 'Leave your guild before you delete your fighter.',
  eraseHandGuild: 'Hand your guild over and leave it before you delete your fighter.',
  eraseCloseGuild: 'Dissolve your guild before you delete your fighter.',
  eraseEndDeal: 'Close your trade before you delete your fighter.',
  eraseMarket: 'The market still holds goods or coins of yours. Wait until the lot is closed.',
  unknownFighter: 'There is no such fighter.',
  marketBookMissing: 'The book of the market is missing.',

  // The door of the world
  saving: 'The world is being saved, please wait.',
  leavingReload: 'This fighter is waiting to be deleted. Reload if you want to keep it.',
  overUseCode: 'Your session has ended. Use your recovery code to come back.',
  regionRests: 'The region is being restored, please wait.',
  outdated: 'The world has a new version. Reload to go on.',
  otherTab: 'This fighter is being played in another tab.',
  regionFull: 'This region is full. Try again later.',
  regionReserved: 'The dock keeps places for a lantern war. Try again in a few minutes.',
  arenaNeedsAccount: 'Link an account to enter the Arena.',
  arenaOnly: 'This fighter can only enter the Arena so far. Give an invitation code in the lobby to enter the Open World.',
  arenaInvites: 'Right now the Arena only takes fighters of the Open World.',
  arenaCrowd: 'Many fighters were made from this network just now. Try again in an hour.',
  arenaFull: 'The Arena is full. Try again later.',
  arenaTooOften: 'You went in and out of the Arena too often. Wait a minute, then try again.',
  tooFast: 'That was too fast. Wait a second, then try again.',
  badPage: 'There is no such page.',

  // Orders that came twice or too late
  orderUsed: 'This order was used for something else.',
  balanceMoved: 'Your balance has just changed, please look again.',
  bellOnce: 'The bell rings only the first time over the lake.',
  badTrip: 'This crossing is not valid.',
  otherServer: 'The region is run by another server now.',
  seatOver: 'Your seat on the boat was kept too long.',

  // What the Tower brings
  eraseWaits: 'This account is about to be deleted.',
  runTaken: 'This run was handed in already.',
  runWrong: 'This receipt is not right.',
  runOther: 'This receipt belongs to another account.',
  runOld: 'This receipt is older than seven days.',
  runDaily: 'The trial of the day gives no ash.',
  runLater: 'This receipt could not be taken yet. Try again later.',
  importUndo: { one: 'Only the last import can be undone, within {n} day.', other: 'Only the last import can be undone, within {n} days.' },
});
