/**
 * Replays one run and ends. A thread of its own (see judge.ts), so that the board goes on answering meanwhile, and
 * so that nothing a tape can do reaches further than this. Plain JavaScript, because not every Node that runs the
 * board in development strips types in a worker.
 */
import { createHash } from 'node:crypto';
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
  const played = inflateRawSync(tape, { maxOutputLength: mostBytes });
  // Taken of what was played and not of what was sent: the same tape can be deflated in many ways. The rules are left
  // out, because whoever asks for a ticket says which ones he has, and could use the same tape once with each.
  const print = createHash('sha256').update(`${seed}\n`).update(played).digest('hex');
  answer = { outcome: replay(played, seed, mostTicks), print };
} catch (error) {
  // The tape is to blame, not the server.
  answer = { doubt: error instanceof Error ? error.message : String(error) };
}
parentPort.postMessage(answer);
