/**
 * The pages and the way through them. Every page of a mode stands in one of six groups, which always come in this
 * order. Nothing here is drawn, and nothing knows which mode it is for: that is in the `Book` it is given.
 */
export const GROUPS = ['character', 'arts', 'map', 'company', 'records', 'menu'] as const;
export type Group = (typeof GROUPS)[number];

/** The pages of a mode. A group opens on its first one, and a group without any is not shown. */
export type Book<Page extends string> = Readonly<Partial<Record<Group, readonly Page[]>>>;

/** One page on the way to the one that is open. It is found again as it was left. `wish`: what he has come to its tab for, if
 * that is not what the tab begins with. It holds until he turns to something else. */
export type Stop<Page extends string> = { id: number; page: Page; tab?: string; wish?: string; top: number; focus?: HTMLElement };

export const groupsIn = <Page extends string>(book: Book<Page>): readonly Group[] => GROUPS.filter((group) => book[group]?.length);

const holds = <Page extends string>(book: Book<Page>, page: Page) => groupsIn(book).find((group) => book[group]!.includes(page));

/** Where the open page stands. One that is in no group counts to the page it was opened from. */
export const groupAt = <Page extends string>(book: Book<Page>, trail: readonly Stop<Page>[]): Group | undefined =>
  trail.map(({ page }) => holds(book, page)).findLast(Boolean);

export class Way<Page extends string> {
  /** The open page is the last one, and before it stand those that he came through. */
  trail: readonly Stop<Page>[] = [];
  /** What was open when he last went back to the fight. */
  private kept: readonly Stop<Page>[] = [];
  private steps = 0;

  /** `tabOf` names the tab that a page opens on, where nobody asks for one. */
  constructor(
    private readonly book: Book<Page>,
    private readonly tabOf: (page: Page) => string | undefined = () => undefined,
  ) {}

  private stop(page: Page, tab = this.tabOf(page), wish?: string): Stop<Page> {
    return { id: ++this.steps, page, tab, ...(wish && { wish }), top: 0 };
  }

  /** A page by itself: from here one step back leads to the fight. */
  show(page: Page, tab?: string): void {
    this.trail = [this.stop(page, tab)];
  }

  /** A page one level further in. */
  open(page: Page, tab?: string, wish?: string): void {
    this.trail = [...this.trail, this.stop(page, tab, wish)];
  }

  back(): void {
    if (this.trail.length > 1) this.trail = this.trail.slice(0, -1);
    else this.leave();
  }

  /** Straight back to the fight, from any depth. */
  leave(): void {
    if (!this.trail.length) return;
    // A page in no group was about something that stood before him, which may be gone.
    const kept = this.trail.filter(({ page }) => holds(this.book, page));
    if (kept.length) this.kept = kept;
    this.trail = [];
  }

  /** What was open last, as he left it, or this page if nothing was. */
  again(page: Page): void {
    if (this.kept.length) this.trail = this.kept;
    else this.show(page);
  }

  enter(group: Group): void {
    const [first] = this.book[group] ?? [];
    if (first) this.show(first);
  }

  /** The group to the left or to the right. After the last one comes the first. */
  turn(step: -1 | 1): void {
    const groups = groupsIn(this.book);
    const at = groupAt(this.book, this.trail);
    const from = at ? groups.indexOf(at) : step > 0 ? -1 : 0;
    this.enter(groups[(from + step + groups.length) % groups.length]);
  }
}
