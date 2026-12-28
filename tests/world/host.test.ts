import { EventEmitter } from 'node:events';
import { fork } from 'node:child_process';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { forkRegion } from '../../server/world/host';

vi.mock('node:child_process', () => ({ fork: vi.fn() }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function region() {
  const child = Object.assign(new EventEmitter(), {
    exitCode: null,
    signalCode: null,
    connected: true,
    send: vi.fn(),
    kill: vi.fn(),
  });
  vi.mocked(fork).mockReturnValue(child as unknown as ReturnType<typeof fork>);
  const lost = vi.fn(),
    opening = forkRegion({ area: 'shore', limit: 4, saved: null }, vi.fn(), lost);
  child.emit('message', { op: 'ready' });
  const port = await opening;
  const beat = () => child.emit('message', { op: 'metrics', stats: {} });
  return { child, lost, port, beat };
}
/** The clock goes on while no timer runs. Afterwards the timers come first and the waiting messages after them. */
function stall(seconds: number) {
  vi.setSystemTime(Date.now() + seconds * 1000);
  vi.advanceTimersByTime(1000);
}

it('does not take its own standstill for that of a region', async () => {
  const { child, lost, port, beat } = await region();
  for (const seconds of [4, 6, 12, 600]) {
    stall(seconds);
    expect(child.kill).not.toHaveBeenCalled();
    beat();
    vi.advanceTimersByTime(4000);
    beat();
  }
  expect(lost).not.toHaveBeenCalled();
  port.dispose();
  expect(child.kill).toHaveBeenCalledWith('SIGTERM');
});
it('still ends a region that says nothing for five seconds, also one that hangs after a standstill', async () => {
  for (const seconds of [0, 8]) {
    const { child, lost, beat } = await region();
    beat();
    if (seconds) stall(seconds);
    vi.advanceTimersByTime(5000);
    expect(child.kill).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(child.kill.mock.calls).toEqual([['SIGKILL']]);
    expect(lost).toHaveBeenCalledTimes(1);
  }
});
