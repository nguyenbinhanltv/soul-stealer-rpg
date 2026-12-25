/** The part of the screen that can be dragged: to turn what is on show, to come nearer, and, in a picture, to move along. */
import { useEffect, useRef, type PointerEvent } from 'react';
import type { GameCommands } from '../store';

/** Radians for a drag across a stage as wide as it is high, and how much nearer one notch of a wheel goes. */
const TURNS = 3.4;
const TILTS = 1.6;
const NOTCH = 0.0011;

/** One finger or the left button turns it, two fingers or the wheel come nearer; `drifts`: two fingers or the right button also move it. */
export function Turntable({ game, drifts = false }: { game: GameCommands; drifts?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const held = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    // React listens for wheels passively, and then the page could not keep its place.
    const roll = (event: WheelEvent) => {
      event.preventDefault();
      game.approachPage(Math.exp(event.deltaY * NOTCH));
    };
    element.addEventListener('wheel', roll, { passive: false });
    return () => element.removeEventListener('wheel', roll);
  }, [game]);

  const grasp = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const fingers = held.current;
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    const { clientX: x, clientY: y } = event;
    const { clientHeight: height } = event.currentTarget;
    const right = (last.x - x) / height;
    const down = (y - last.y) / height;
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(x - other.x, y - other.y);
      if (after > 0) game.approachPage(before / after);
      // Each of the two fingers tells half of the way.
      if (drifts) game.driftPicture(right / 2, down / 2);
    } else if (drifts && event.buttons === 2) game.driftPicture(right, down);
    else game.turnPage(right * TURNS, down * TILTS);
    fingers.set(event.pointerId, { x, y });
  };
  const letGo = (event: PointerEvent<HTMLDivElement>) => held.current.delete(event.pointerId);

  return <div ref={stage} className="turntable" onPointerDown={grasp} onPointerMove={drag} onPointerUp={letGo} onPointerCancel={letGo} onContextMenu={(event) => event.preventDefault()} />;
}
