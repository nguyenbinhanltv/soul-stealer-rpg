/**
 * Plays the runs that wait for it again, one at a time, and enters those that came to what was claimed. The queue is
 * in the database, so a server that ends in the middle of it leaves it to the next one.
 */
import { Worker } from 'node:worker_threads';
import { MOST_BYTES, MOST_TICKS } from './limits.ts';
import { seedOf, selfOf, type RunDetails, type RunResult } from './protocol.ts';
import type { Shelf } from './shelf.ts';
import type { Store, Trial } from './store.ts';

/** Milliseconds. A run of 24 minutes takes two seconds, or half a minute on a processor that has hardly any time for it. */
const PATIENCE = 180_000;
/** A replay needs less than 16 MB. The container has 192 for everything, and the server itself takes up to 105 of them. */
const MEMORY = { maxOldGenerationSizeMb: 32, maxYoungGenerationSizeMb: 8 };

export type Outcome = RunResult & { details: RunDetails };
type Answer = { outcome: Outcome } | { doubt: string };

/** What the replay came to, if that is not what was claimed. */
function difference(claim: Trial, { details, ...outcome }: Outcome): string | null {
  const said = { ...claim, calling: claim.calling ?? 'sword' }, was = { ...outcome, calling: selfOf(details.calling ?? 'sword', details.vows) };
  const parts = (['wave', 'points', 'kills', 'time', 'calling'] as const).filter((key) => said[key] !== was[key]);
  return parts.length === 0 ? null : parts.map((key) => `${key} ${said[key]}, replayed ${was[key]}`).join('; ');
}

export class Judge {
  readonly shelf: Shelf;
  private readonly store: Store;
  private worker: Worker | null = null;
  private busy = false;
  private closed = false;

  constructor(store: Store, shelf: Shelf) {
    this.store = store;
    this.shelf = shelf;
    this.wake();
  }

  /** There may be something to do. */
  wake(): void {
    if (this.busy || this.closed) return;
    this.busy = true;
    void this.work()
      .catch((error: unknown) => console.error('the judge has stopped until the next run:', error))
      .finally(() => (this.busy = false));
  }

  private async work(): Promise<void> {
    // After the caller has had his answer.
    await new Promise((done) => setImmediate(done));
    for (let trial = this.next(); trial; trial = this.next()) {
      const answer = await this.replay(trial);
      if (this.closed) return;
      // It will be tried again, or given up by the store.
      if (!answer) continue;
      const doubt = 'doubt' in answer ? answer.doubt : difference(trial, answer.outcome);
      if (doubt) console.warn(`run ${trial.id} refused: ${doubt}`);
      this.store.settle(trial.id, doubt ?? (answer as { outcome: Outcome }).outcome.details);
    }
  }

  private next(): Trial | undefined {
    return this.closed ? undefined : this.store.nextTrial();
  }

  /** Null if it was not the fault of the run. */
  private replay({ id, rules, tape, longest }: Trial): Promise<Answer | null> {
    const file = this.shelf.find(rules);
    if (!file) return Promise.resolve({ doubt: `the rules ${rules} are gone` });
    return new Promise((resolve) => {
      const workerData = { file, tape, seed: seedOf(id), mostTicks: Math.min(MOST_TICKS, longest * 60), mostBytes: MOST_BYTES };
      const worker = new Worker(new URL('./trial.js', import.meta.url), { workerData, resourceLimits: MEMORY, execArgv: [] });
      this.worker = worker;
      const patience = setTimeout(() => end(null, 'it took too long'), PATIENCE);
      const end = (answer: Answer | null, trouble?: unknown) => {
        clearTimeout(patience);
        this.worker = null;
        if (trouble && !this.closed) console.error(`run ${id} could not be replayed:`, trouble);
        void worker.terminate();
        resolve(answer);
      };
      worker.once('message', (answer: Answer) => end(answer));
      worker.once('error', (error) => end(null, error));
      worker.once('exit', () => end(null));
    });
  }

  close(): void {
    this.closed = true;
    void this.worker?.terminate();
  }
}
