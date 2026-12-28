/** Where the interface lies over the picture, for whatever is drawn in it and must not end up underneath. */
import type { Panel } from '../render/beyond';

/** Whatever is there for good or under a thumb. Words that come and go in the middle are left out. */
const SOLID = ['.hud__status', '.world-crew', '.world-watch', '.boss', '.quick', '.note', '.vitals', '.arsenal', '.touch__buttons', '.stick__base'].join();

/** Asks the page for its layout, so not on every frame. */
export function readPanels(): Panel[] {
  return Array.from(document.querySelectorAll(SOLID), (element) => element.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)
    .map(({ left, top, right, bottom }) => ({ left, top, right, bottom }));
}
