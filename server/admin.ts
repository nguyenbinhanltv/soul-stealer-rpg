/**
 * Looks after the board, also while the server runs. Places are those of the all-time board.
 *
 *   node server/admin.ts list [how many]
 *   node server/admin.ts rename <place> <name>
 *   node server/admin.ts remove <place>
 *   node server/admin.ts backup <file>
 */
import { tidyName } from './protocol.ts';
import { Store } from './store.ts';

const [command, first = '', ...rest] = process.argv.slice(2);
const store = new Store(process.env.BOARD_FILE ?? 'data/board.sqlite');

function at(place: string) {
  const row = /^[1-9]\d*$/.test(place) ? store.top('all', Number(place))[Number(place) - 1] : undefined;
  if (!row) throw new Error(`nobody is in place ${place || '(none given)'}`);
  return row;
}

try {
  switch (command) {
    case 'list':
      store.top('all', Number(first) || 20).forEach(({ name, wave, points, kills, time, at: when }, i) => {
        console.log([i + 1, name, `wave ${wave}`, `${points} points`, `${kills} kills`, `${Math.round(time)} s`, new Date(when).toISOString()].join('\t'));
      });
      break;
    case 'rename': {
      const { player, name } = at(first);
      const wanted = tidyName(rest.join(' '));
      if (!wanted) throw new Error('this name will not do');
      store.rename(player, wanted);
      console.log(`${name} is now ${wanted}`);
      break;
    }
    case 'remove': {
      const { player, name } = at(first);
      store.remove(player);
      console.log(`${name} is off the board`);
      break;
    }
    case 'backup':
      if (!first) throw new Error('name the file to write');
      store.backup(first);
      console.log(`copied to ${first}`);
      break;
    default:
      throw new Error('use list, rename, remove or backup');
  }
} catch (error) {
  console.error(`error: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  store.close();
}
