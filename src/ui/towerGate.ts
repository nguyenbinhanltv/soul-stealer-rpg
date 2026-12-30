/** The gate at Bến Đèn, as the page knows it. Whoever has come to the Tower by it is offered the way back, in this tab and
 * until he is in the open world or the arena again. The first page has this, so nothing of the open world belongs in here. */

const KEY = 'hk-tower-gate';
let here = false;
/** He has chosen the way back, and the lobby goes it for him as soon as it can. */
let leaving = false;

export function cameByGate(): boolean {
  try {
    return here || sessionStorage.getItem(KEY) === '1';
  } catch {
    return here;
  }
}
export function comeByGate(came: boolean): void {
  here = came;
  leaving = false;
  try {
    if (came) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch {
    // It lasts as long as this page.
  }
}
/** Back to Bến Đèn from the middle of the Tower. */
export function leaveByGate(game: { toTitle(): void }): void {
  leaving = true;
  game.toTitle();
}
export const isLeaving = () => leaving;
export const hasLeft = () => void (leaving = false);
