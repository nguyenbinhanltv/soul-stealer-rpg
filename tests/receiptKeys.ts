import { generateKeyPairSync } from 'node:crypto';

/** A pair as `scripts/k3s.sh receipts` makes it, for one test and never again. */
export function receiptKeys() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    secret: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    known: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
  };
}
