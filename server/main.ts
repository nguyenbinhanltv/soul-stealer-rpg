/**
 * The board server: `node server/main.ts`. It runs beside nginx in the same pod and needs nothing but Node.
 *
 *   PORT, HOST    where it listens; 8081 on this computer only, unless told otherwise
 *   BOARD_FILE    the database; data/board.sqlite unless told otherwise
 */
import { createServer } from 'node:http';
import { createApi } from './api.ts';
import { Store } from './store.ts';

const { PORT = '8081', HOST = '127.0.0.1', BOARD_FILE = 'data/board.sqlite' } = process.env;

/** Without its file it still answers, with a refusal. If it ended instead, the pod, and with it the game, would go out of service. */
function open(): Store | null {
  try {
    return new Store(BOARD_FILE);
  } catch (error) {
    console.error(`cannot open ${BOARD_FILE}, so the board stays closed:`, error);
    return null;
  }
}

const store = open();
const server = createServer({ requestTimeout: 10_000, headersTimeout: 5_000 }, createApi(store));
server.listen(Number(PORT), HOST, () => console.log(`board ${store ? 'open' : 'closed'} on ${HOST}:${PORT}`));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    server.close(() => {
      store?.close();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
