import type { Notice } from './WorldSheet';

/** What was found, what is saved, what the party says, and what was refused. */
export const LOOT = 0,
  SAVED = 1,
  PARTY = 2,
  REFUSED = 3;
type Note = { text: string; weight: number };

/** One note at a time. A lighter one waits until the heavier is read, and only the last of the heaviest waits. */
export class Notes {
  private on?: Note;
  private next?: Note;
  private timer?: ReturnType<typeof setTimeout>;
  constructor(private readonly show: (notice?: Notice) => void) {}

  add(text: string, weight: number) {
    const note = { text, weight };
    if (!this.on || weight >= this.on.weight) this.put(note);
    else if (!this.next || weight >= this.next.weight) this.next = note;
  }
  dismiss(text: string) {
    if (this.next?.text === text) this.next = undefined;
    if (this.on?.text === text) this.advance();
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
    this.on = this.next = undefined;
    if (next) this.put(next);
    else this.clear();
  }
  private put(note: Note) {
    clearTimeout(this.timer);
    this.on = note;
    const refused = note.weight === REFUSED;
    this.show({ text: note.text, refused });
    this.timer = setTimeout(() => this.advance(), refused ? 6000 : 3500);
  }
}
