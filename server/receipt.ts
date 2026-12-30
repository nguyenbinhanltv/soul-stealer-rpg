/**
 * A receipt says what a run in the Tower came to, in words that nobody else can write. The board signs it, because it has
 * played the run again and keeps the key. The page carries it, and the open world checks it: that server knows only the
 * public half, so whoever gets into it cannot make one. The board never tells the open world anything itself. It only
 * asks it when the seasons are (almanac.ts).
 *
 *   RECEIPT_KEY          for the board: an Ed25519 key, PKCS #8 in base64
 *   WORLD_RECEIPT_KEYS   for the world: its public halves, SPKI in base64, with commas between them. Two while a key
 *                        is being changed
 *
 * `scripts/k3s.sh receipts` makes the pair and stores it. Nothing here ever writes the private half anywhere.
 */
import { createHash, createPrivateKey, createPublicKey, sign, verify, type KeyObject } from 'node:crypto';
import { isCalling, isKey, stampOf, VOWS, type Calling, type RunResult } from './protocol.ts';

export interface Receipt extends RunResult {
  /** The ticket of the run. */
  run: string;
  /** Who played it, under a name that says nothing to anybody but the two servers. */
  player: string;
  /** The account it is for, as the world calls it to the page. */
  account: string;
  /** Says nothing about the seasons there are (`stampOf`). */
  season: number;
  /** When it was handed in, in milliseconds. */
  at: number;
  /** What he fought as. Left out by a board from before there was a choice. */
  calling?: Calling;
  /** How many of the rules of Tầng Kiếp he had sworn. Left out if that was none. Then it is no record of the usual Tower. */
  sworn?: number;
}

/** Goes in front of what is signed, so that a signature is good for a receipt and for nothing else. */
const MARK = 'hon-kiem receipt 1\n';
const LONGEST = 1024;
export const isAccount = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
const isPlayer = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

/** The world has no need to know what the board calls a player. */
export const playerMark = (player: string) => createHash('sha256').update('receipt ' + player).digest('hex');

const nameOf = (key: KeyObject) => createHash('sha256').update(key.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 8);

/** `text` is never part of the error: it would end up in a log. */
function read(text: string, of: (der: Buffer) => KeyObject, what: string): KeyObject {
  let key: KeyObject | undefined;
  try {
    key = of(Buffer.from(text.trim(), 'base64'));
  } catch {
    // Said below, in our own words.
  }
  if (key?.asymmetricKeyType !== 'ed25519') throw new Error(`${what} is not an Ed25519 key in base64`);
  return key;
}
const readPrivate = (text: string) => read(text, (key) => createPrivateKey({ key, format: 'der', type: 'pkcs8' }), 'RECEIPT_KEY');
const readPublic = (text: string) => read(text, (key) => createPublicKey({ key, format: 'der', type: 'spki' }), 'one of WORLD_RECEIPT_KEYS');

/** For the board. */
export class Signer {
  /** Which key it is. The public half tells the same name. */
  readonly name: string;
  private readonly key: KeyObject;

  constructor(text: string) {
    this.key = readPrivate(text);
    this.name = nameOf(createPublicKey(this.key));
  }

  write(receipt: Receipt): string {
    const said = `${this.name}.${Buffer.from(JSON.stringify(receipt)).toString('base64url')}`;
    return `${said}.${sign(null, Buffer.from(MARK + said), this.key).toString('base64url')}`;
  }
}

/** For the world. Without a key it believes nothing. */
export class Reader {
  private readonly keys = new Map<string, KeyObject>();

  constructor(texts = '') {
    for (const text of texts.split(',').filter((each) => each.trim())) {
      const key = readPublic(text);
      this.keys.set(nameOf(key), key);
    }
  }

  get names(): string[] {
    return [...this.keys.keys()];
  }

  /** Whether it goes by a key that is not known here, as while a key is being changed. */
  stranger(text: unknown): boolean {
    const name = typeof text === 'string' && /^[0-9a-f]{8}(?=\.)/.exec(text)?.[0];
    return !!name && !this.keys.has(name);
  }

  /** What it says, or null if no board of ours has said it. Whether it still counts is for the world to decide. */
  open(text: unknown): Receipt | null {
    if (typeof text !== 'string' || text.length > LONGEST) return null;
    const [name, body, signature, more] = text.split('.');
    const key = this.keys.get(name);
    if (!key || !body || !signature || more !== undefined) return null;
    if (!verify(null, Buffer.from(MARK + `${name}.${body}`), key, Buffer.from(signature, 'base64url'))) return null;
    const receipt = JSON.parse(Buffer.from(body, 'base64url').toString()) as Receipt;
    const { run, player, account, wave, points, kills, time, season, at, calling = 'sword', sworn = 0 } = receipt;
    // Our own board has written it, but it may be a newer one that means something else by it.
    const known = isKey(run) && isPlayer(player) && isAccount(account) && [wave, points, kills, season, at, sworn].every((n) => Number.isSafeInteger(n) && n >= 0) && wave > 0 && Number.isFinite(time) && time >= 0 && season === stampOf(at) && isCalling(calling) && sworn <= VOWS.length;
    return known ? { run, player, account, wave, points, kills, time, season, at, calling, ...(sworn > 0 && { sworn }) } : null;
  }
}
