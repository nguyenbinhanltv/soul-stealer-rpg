/** For what has to be read: the time counts only while the page moves. On its first visit it may stand still for many seconds, until
 * the graphics card knows every shader, and what is on the screen by then nobody has seen yet. Returns what calls it off. */
const STEP = 500;
export function afterReading(ms: number, done: () => void): () => void {
  let left = ms,
    timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    const step = Math.min(STEP, left);
    timer = setTimeout(() => ((left -= step) > 0 ? wait() : done()), step);
  };
  wait();
  return () => clearTimeout(timer);
}
