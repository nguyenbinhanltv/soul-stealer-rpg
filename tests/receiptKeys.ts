import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { isDailyRun } from '../server/protocol';

/** A pair as `scripts/k3s.sh receipts` makes it, for one test and never again. */
export function receiptKeys() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    secret: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    known: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
  };
}

/** A run as the board numbers it: never like the trial of a day, which one number in 65,536 looks like (server/store.ts). */
export function runId(): string {
  let id = randomUUID();
  while (isDailyRun(id)) id = randomUUID();
  return id;
}
