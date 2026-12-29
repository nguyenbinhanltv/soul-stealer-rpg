/** What only shows in the next frames, or not at all. Everything else is answered once it is saved or refused. */
const LIVE = /^(goal|walk|run(?!:drop:)|vs|study|team|trip|ward|arena:(ask|yes)):|^arena:no$|^hall:read(:|$)/;
const MOVES = /^(halt|salute|revive|stone|ride|train(:[a-z:]+)?|travel|summon|bridge-home|bell-dock|bell-shrine)$/;
export const isSaved = (command: string) => !LIVE.test(command) && !MOVES.test(command);

type Send = (command: string) => void;
/** For a button with a command of its own. It alone waits for the answer, and the others stay free. */
export const pressing = (send: Send, sending: string | undefined, start: string) => (arg: string) => ({
  onClick: () => send(start + arg),
  sending: sending === start + arg,
});

/** An answer that has not come by then is lost, or there was none. */
const PATIENCE = 4000;

/** The last command that is still on its way, so that a second tap does not send it twice. */
export class Pending {
  private command = '';
  private until = 0;

  /** False if this very command is on its way already. */
  take(command: string, now: number): boolean {
    if (!isSaved(command)) return true;
    if (command === this.command && now < this.until) return false;
    this.command = command;
    this.until = now + PATIENCE;
    return true;
  }
  busy(now: number): boolean {
    return now < this.until;
  }
  /** Which command that is, so that its own button can say so. */
  sending(now: number): string {
    return this.busy(now) ? this.command : '';
  }
  settle(): void {
    this.until = 0;
  }
}
