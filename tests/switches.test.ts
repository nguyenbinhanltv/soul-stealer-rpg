import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DEFAULTS } from '../src/flags';
import { features } from '../src/world/journey';
// @ts-expect-error The scripts that check the running game are plain JavaScript.
import { closed } from '../scripts/verify/world-sets.mjs';

type Row = { where: string; name: string; open: boolean };
const text = readFileSync('docs/STATUS.md', 'utf8').replaceAll('\r\n', '\n');
/** The one table of docs/STATUS.md with every switch, line by line. */
const rows: Row[] = [...text.matchAll(/^\| (page|server) \| `(\w+)` \| [^|\n]+ \| (open|closed) \| [^|\n]+ \|$/gm)].map(([, where, name, state]) => ({ where, name, open: state === 'open' }));
const of = (where: string) => rows.filter((row) => row.where === where);
const names = (some: readonly Row[]) => some.map(({ name }) => name).sort();
const open = (where: string) => names(of(where).filter((row) => row.open));

/** Three switches of the server that no fighter knows of, see `switchesOf`. */
const own = ['account', 'tower', 'season'];

it('the table of switches has every flag of the page and every feature of the server, once', () => {
  expect(names(of('page'))).toEqual(Object.keys(DEFAULTS).sort());
  expect(names(of('server'))).toEqual([...features, ...own].sort());
  // A line that is written otherwise would be passed over in silence.
  const table = text.slice(text.indexOf('| Where | Switch |')).split('\n\n')[0];
  expect(table.split('\n')).toHaveLength(rows.length + 2);
});

it('says of every flag of the page whether everybody has it', () => {
  expect(open('page')).toEqual(Object.entries(DEFAULTS).flatMap(([name, everybody]) => (everybody ? name : [])).sort());
});

it('says of every feature of the server whether the live one has it', () => {
  const live = readFileSync('deploy/k3s/app.yaml', 'utf8').match(/name: WORLD_FEATURES, value: "([^"]*)"/)?.[1] ?? '';
  expect(open('server')).toEqual(live.split(',').sort());
});

it('calls closed what no group opens', () => {
  expect(names(of('server').filter((row) => !row.open))).toEqual([...closed].sort());
});
