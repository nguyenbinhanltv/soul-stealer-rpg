import type { Pose } from '../world/protocol';
import type { Notice } from './hub/Frame';

/** What was found, what is saved, what the party says, and what was refused. */
export const LOOT = 0,
  SAVED = 1,
  PARTY = 2,
  REFUSED = 3;
/** `read`: it is said only once and there is more to read, so he is told when he has had the time for it. `again` says it
 * once more, for a page whose language has changed since. */
type Note = { text: string; weight: number; read?(): void; again?(): string };

/** A boss close by has begun a blow that has not landed yet. */
export const looming = (bosses: (Pose | undefined)[], tick: number) =>
  bosses.some((a) => !!a && a.hp > 0 && a.warn > tick);

/** One note at a time. A lighter one waits until the heavier is read, and only the last of the heaviest waits. */
export class Notes {
  private on?: Note;
  private next?: Note;
  private timer?: ReturnType<typeof setTimeout>;
  private held = false;
  constructor(private readonly show: (notice?: Notice) => void) {}

  add(text: string, weight: number, read?: () => void, again?: () => string) {
    if (this.on?.text===text && this.on.weight===weight) return;
    const note = { text, weight, read, again };
    if (!this.waits(note) && (!this.on || weight >= this.on.weight)) {
      // What is only said once comes back after this, if nothing else waits.
      if (this.on?.read) this.next ??= this.on;
      this.put(note);
    }
    else if (!this.next || weight >= this.next.weight) this.next = note;
  }
  dismiss(text: string) {
    if (this.next?.text === text) this.next = undefined;
    if (this.on?.text === text) this.advance();
  }
  /** While a boss warns, what was found or reached waits. The party and a refusal do not. */
  hold(on: boolean) {
    this.held = on;
    const { next } = this;
    if (on || this.on || !next) return;
    this.next = undefined;
    this.put(next);
  }
  private waits(note: Note) {
    return this.held && note.weight < PARTY;
  }
  clear() {
    clearTimeout(this.timer);
    this.on = this.next = undefined;
    this.show(undefined);
  }
  dispose() {
    clearTimeout(this.timer);
  }
  private advance() {
    const { next } = this;
    clearTimeout(this.timer);
    this.on = undefined;
    if (next && !this.waits(next)) {
      this.next = undefined;
      this.put(next);
    } else this.show(undefined);
  }
  private put(note: Note) {
    clearTimeout(this.timer);
    this.on = note;
    const refused = note.weight === REFUSED;
    this.show({ text: note.text, refused, again: note.again });
    this.timer = setTimeout(
      () => {
        note.read?.();
        this.advance();
      },
      refused || note.read ? 6000 : 3500,
    );
  }
}
