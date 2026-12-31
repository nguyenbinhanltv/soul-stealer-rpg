/**
 * The board server: `node server/main.ts`. It runs beside nginx in the same pod and needs nothing but Node.
 *
 *   PORT, HOST    where it listens; 8081 on this computer only, unless told otherwise
 *   BOARD_FILE    the database; data/board.sqlite unless told otherwise. The rules of the last versions and a copy
 *                 of the database for each of the last days lie beside it
 *   RULES_FILE    the rules of this version, from `pnpm build`; dist/rules.js unless told otherwise
 *   RECEIPT_KEY   signs what the open world pays for (receipt.ts); without it there are no receipts
 *   WORLD_URL     where the open world tells when the seasons are (almanac.ts); without it there are none
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { follow } from './almanac.ts';
import { createApi, type Desk } from './api.ts';
import { Judge } from './judge.ts';
import { Signer } from './receipt.ts';
import { Shelf } from './shelf.ts';
import { Store } from './store.ts';

const { PORT = '8081', HOST = '127.0.0.1', BOARD_FILE = 'data/board.sqlite', RULES_FILE = 'dist/rules.js', RECEIPT_KEY, WORLD_URL } = process.env;
const FOLDER = dirname(BOARD_FILE);
const HOUR = 3600_000;

/** Without its file it still answers, with a refusal. If it ended instead, the pod, and with it the game, would go out of service. */
function open(): Desk | null {
  try {
    const store = new Store(BOARD_FILE);
    const shelf = new Shelf(join(FOLDER, 'rules'));
    attempt(`read ${RULES_FILE}, so there are no tickets`, () => (shelf.own = shelf.put(readFileSync(RULES_FILE))));
    let signer: Signer | null = null;
    if (RECEIPT_KEY) attempt('sign, so there are no receipts', () => (signer = new Signer(RECEIPT_KEY)));
    return { store, judge: new Judge(store, shelf), signer };
  } catch (error) {
    console.error(`cannot open ${BOARD_FILE}, so the board stays closed:`, error);
    return null;
  }
}

/** What the board can do without. */
function attempt(what: string, work: () => void): void {
  try {
    work();
  } catch (error) {
    console.error(`cannot ${what}:`, error);
  }
}

const desk = open();
const server = createServer({ requestTimeout: 10_000, headersTimeout: 5_000 }, createApi(desk));
server.listen(Number(PORT), HOST, () => console.log(`board ${desk ? 'open' : 'closed'} on ${HOST}:${PORT}, rules ${desk?.judge.shelf.own ?? 'missing'}, receipts ${desk?.signer?.name ?? 'none'}`));

if (desk) {
  const { store, judge } = desk;
  const keepHouse = () => {
    attempt('copy the board', () => store.keepCopy(join(FOLDER, 'copies'), Date.now()));
    attempt('tidy the rules', () => judge.shelf.tidy(Date.now()));
  };
  const rightSeasons = () => attempt('put the boards of the seasons right', () => store.arrangeTerms(Date.now()));
  keepHouse();
  rightSeasons();
  setInterval(keepHouse, HOUR).unref();
  // During a release the server from before goes on beside this one for a moment.
  setTimeout(() => {
    attempt('fill the boards of the callings', () => store.fill());
    rightSeasons();
  }, HOUR).unref();
  if (WORLD_URL) follow(store, WORLD_URL);
}

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    desk?.judge.close();
    server.close(() => {
      desk?.store.close();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
