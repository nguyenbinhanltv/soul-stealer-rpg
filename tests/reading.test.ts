/** How long a line stands that is said only once: for as long as he can read it, not for as long as the page takes to begin. */
import { expect, it, vi } from 'vitest';
import { Notes, SAVED } from '../src/ui/notes';
import { afterReading } from '../src/ui/reading';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Like a page that builds what the graphics card needs: nothing else happens in the meantime. */
const standStill = (ms: number) => {
  for (const end = performance.now() + ms; performance.now() < end; );
};

it('does not count the time in which the page stands still', async () => {
  const read = vi.fn(), shown: (string | undefined)[] = [];
  const notes = new Notes((notice) => shown.push(notice?.text));
  notes.add('Phím đã đổi', SAVED, read);
  // Longer than the whole line is meant to stand.
  standStill(6200);
  await wait(300);
  expect(read).not.toHaveBeenCalled();
  expect(shown).toEqual(['Phím đã đổi']);
  notes.dispose();
}, 20_000);

it('is over in its time while the page moves, and never once it is called off', () => {
  vi.useFakeTimers();
  try {
    const [done, never] = [vi.fn(), vi.fn()];
    afterReading(6000, done);
    const halt = afterReading(3500, never);
    vi.advanceTimersByTime(3400);
    halt();
    vi.advanceTimersByTime(2500);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(done).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(9000);
    expect([done.mock.calls.length, never.mock.calls.length]).toEqual([1, 0]);
  } finally {
    vi.useRealTimers();
  }
});
