/**
 * Replays one run and ends. A thread of its own (see judge.ts), so that the board goes on answering meanwhile, and
 * so that nothing a tape can do reaches further than this. Plain JavaScript, because not every Node that runs the
 * board in development strips types in a worker.
 */
import { setPriority } from 'node:os';
import { pathToFileURL } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { inflateRawSync } from 'node:zlib';

const { file, tape, seed, mostTicks, mostBytes } = workerData;

// On Linux this is the priority of the thread alone. Elsewhere it would be that of the whole server.
if (process.platform === 'linux') {
  try {
    setPriority(10);
  } catch {
    // Then it competes as an equal.
  }
}

const { replay } = await import(pathToFileURL(file).href);
let answer;
try {
  answer = { outcome: replay(inflateRawSync(tape, { maxOutputLength: mostBytes }), seed, mostTicks) };
} catch (error) {
  // The tape is to blame, not the server.
  answer = { doubt: error instanceof Error ? error.message : String(error) };
}
parentPort.postMessage(answer);
