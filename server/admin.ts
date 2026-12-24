/**
 * Looks after the board, also while the server runs. Places are those of the all-time board.
 *
 *   node server/admin.ts list [how many]
 *   node server/admin.ts rename <place> <name>
 *   node server/admin.ts remove <place>
 *   node server/admin.ts backup <file>
 *   node server/admin.ts restore <file | ->   adds a backup, or an export (GET /api/export, also from standard input)
 *   node server/admin.ts doubts               runs of the last week that the replay did not bear out
 */
import { readFileSync } from 'node:fs';
import { tidyName, type ExportLine, type RunResult } from './protocol.ts';
import { Store } from './store.ts';

const [command, first = '', ...rest] = process.argv.slice(2);
const store = new Store(process.env.BOARD_FILE ?? 'data/board.sqlite');

function at(place: string) {
  const row = /^[1-9]\d*$/.test(place) ? store.top('all', Number(place))[Number(place) - 1] : undefined;
  if (!row) throw new Error(`nobody is in place ${place || '(none given)'}`);
  return row;
}

const described = ({ name, wave, points, kills, time, at: when }: RunResult & { name: string; at: number }) => [name, `wave ${wave}`, `${points} points`, `${kills} kills`, `${Math.round(time)} s`, new Date(when).toISOString()];

const linesOf = (text: string): ExportLine[] => text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as ExportLine);

try {
  switch (command) {
    case 'list':
      store.top('all', Number(first) || 20).forEach((row, i) => {
        console.log([i + 1, ...described(row), row.proven === row.points ? 'replayed' : 'not replayed'].join('\t'));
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
    case 'restore': {
      if (!first) throw new Error('name the file to read');
      const count = first.endsWith('.sqlite') ? store.restoreCopy(first) : store.restoreExport(linesOf(readFileSync(first === '-' ? 0 : first, 'utf8')));
      console.log(`read ${count} lines`);
      break;
    }
    case 'doubts':
      for (const row of store.doubts()) console.log([row.id, ...described(row), `rules ${row.rules}`, row.doubt].join('\t'));
      break;
    default:
      throw new Error('use list, rename, remove, backup, restore or doubts');
  }
} catch (error) {
  console.error(`error: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  store.close();
}
