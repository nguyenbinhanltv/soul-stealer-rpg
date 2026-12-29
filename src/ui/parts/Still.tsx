import { memo, type ReactNode } from 'react';
import { HZ, type Frame } from '../../world/protocol';

interface StillProps {
  draw(): ReactNode;
  /** What is shown. Without it the page rests, as one does that is covered by another. */
  on?: readonly unknown[];
}

export const rests = (last: StillProps, next: StillProps): boolean =>
  !next.on || (last.on?.length === next.on.length && next.on.every((value, i) => Object.is(value, last.on![i])));

/** A page is read, not watched, so it is drawn anew when something on it has changed and not with every frame. */
export const Still = memo(function Still({ draw }: StillProps) {
  return draw();
}, rests);

/** What a page may show of a frame: distances and waits once a second, and at once what the player has just caused. */
export const glance = (f: Frame): string =>
  JSON.stringify([
    Math.floor(f.tick / HZ),
    [f.area, f.winter, f.iceOpen, f.camps, f.gate.phase, f.warden],
    [f.combat, !!f.dead, f.riding, f.walking, f.trip?.state],
    [f.lobby, f.challenge, f.practice?.id, f.practice?.demo, f.duel?.id, f.duel?.count, f.run?.step, f.run?.choice, f.run?.kind === 'hunt' && f.run.phase],
  ]);
