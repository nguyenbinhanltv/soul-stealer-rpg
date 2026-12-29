/** An account of one's own: signing in, the codes for a lost one, and what happens when it changes hands. */
import { area } from '../phrase';

export default area({
  /** Signs in and makes the account when there is none yet. */
  open: 'Sign in',
  bare: '{provider} · No character yet',
  logout: 'Sign out',
  close: 'Delete account',
  closeWarning: 'This deletes the sign-ins and recovery codes of this account. Signing in again makes a new one.',
  closed: 'Account deleted.',
  /** Beside the warning, once accounts can keep the Tower. An account without anything of it goes at once. */
  closeWait: {
    one: 'If this account holds Infinite Tower progress, both are deleted after {n} day. Until then you can change your mind.',
    other: 'If this account holds Infinite Tower progress, both are deleted after {n} days. Until then you can change your mind.',
  },
  /** The same for an account with a fighter, beside how long he can still be kept. */
  closeToo: 'Infinite Tower progress and settings on this account are deleted too.',
  /** An account without a fighter, and the day on which it goes. */
  closing: 'This account will be deleted on {day}.',
  stay: 'Keep account',
  stays: 'Account kept.',
  lost: 'Lost my {provider} account',
  lostWarning: 'The {provider} account you just chose will replace the lost one. Every other device is signed out at once.',
  recover: 'Get account back',
  /** For somebody who has already signed in with a new one. */
  recoverOld: 'Get an old account back',

  /** A moment to the minute. */
  moment: '{time} on {day}',
  /** To whoever has it now. The ways are how somebody else can still get it. */
  settling:
    'This account was just recovered. From now until {until}, {ways} can still take it back, and you cannot make new codes, delete, trade, give to your guild or change its affairs.',
  formerWay: 'the {provider} account it had before',
  codeWay: 'another recovery code',
  bothWays: 'the {provider} account it had before or another recovery code',
  settled:
    'You have your account back, and every old recovery code is void. Make new codes right after {until}. From now until then you cannot delete, trade, give to your guild or change its affairs either.',
  /** After those days, to somebody who has nothing left for the next time. */
  due: 'The three days are over. This account has no recovery codes, so make a new set.',
  /** To a browser that was put out, by what they can do about it. */
  movedBack: 'Your account came back to you at {at}, so the old session on this device is over. Sign in again.',
  movedFormer:
    'At {at} somebody used a recovery code to move this account to another {provider} account. If that was not you, sign in as before or enter another code, by {until} at the latest.',
  movedCode:
    'At {at} somebody used a recovery code to move this account to another {provider} account. If that was not you, enter another code by {until} at the latest. With no code left, give the operator the number {ref}.',
  movedOperator:
    'At {at} this account went to somebody else, and your recovery codes no longer work. If it is yours, give the operator the number {ref} right away, by {until} at the latest.',
  /** To somebody who signs in where the account was before. */
  undo: 'At {at} somebody used a recovery code to move this account to another {provider} account. You can take it back until {until}. When you do, every other device is signed out at once and every old recovery code is void.',
  /** In a game that has been cut off. */
  gameMoved: 'This account has just changed hands, so this session is over. Enter again to see what to do.',
  recovered: 'You have your account back.',
  recoveredLeft: { one: 'You have your account back. {n} code left.', other: 'You have your account back. {n} codes left.' },
  unanswered: 'No answer yet. If the field for the code is gone, sign in with the account you just chose.',
  /** Typed where only the code of a guest works. */
  wrongDoor: 'That code belongs to an account. Choose Lost my {provider} account.',

  make: 'Make recovery codes',
  renew: 'Make new codes',
  renewWarning: {
    one: 'The old set has {n} code left. It stops working once you have saved the new one.',
    other: 'The old set has {n} codes left. They stop working once you have saved the new ones.',
  },
  makeWarning: 'The codes are shown only once. Have a place ready to keep them.',
  later: 'Later',
  listTitle: 'Account recovery codes',
  listWhy:
    'If you lose your {provider} account, enter one of these to get this one back. Each works once. Keep them private: whoever has a code can take the account.',
  listOnce: 'These codes are not shown again. Unless you confirm that you saved them, they are void after an hour.',
  copy: 'Copy codes',
  copied: 'Copied',
  copyByHand: 'Could not copy. Select the codes and copy them by hand.',
  saved: 'Saved, continue',
  kept: 'Codes saved',
  unsaved: 'No answer yet. Please press again.',
  failed: 'Could not make the codes. Try again later.',
  none: 'No recovery codes yet.',
  waiting: 'A set made at {made} has not been confirmed and is void after an hour. If you did not make it, void it now.',
  void: 'Void the waiting set',
  voided: 'The waiting set is void.',
  left: { one: '{n} code left, made on {day}.', other: '{n} codes left, made on {day}.' },
  why: 'If you lose your {provider} account, only these codes get your character back.',
  again: 'Make codes',
  leave: 'You may have to sign in again, which takes you away from the dock for a moment.',
  eraseLater: 'This account was just recovered. You can delete after {until}.',

  /** A guild whose time to close has come while the account of its head can still go back. */
  guildWaits: "Due to close, but waiting for its head's account to settle. Guild affairs are locked for now.",
});
