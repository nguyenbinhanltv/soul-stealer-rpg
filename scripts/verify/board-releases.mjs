/** The board server that players use now and this one take turns with one file, as during a release and after going back
 * from it: whatever one of them has written the other can read, and no season loses anything by it. HK_RELEASES names other
 * versions, with commas between them. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { running } from './world-fixture.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const [HOUR, DAY] = [3600_000, 24 * 3600_000];
/** A Monday. */
const FIRST = Date.UTC(2027, 2, 1);
const terms = [
  { number: 1, begins: FIRST, ends: FIRST + 56 * DAY, name: { vi: 'Mùa thứ nhất', en: 'Season One' } },
  { number: 2, begins: FIRST + 56 * DAY, ends: FIRST + 112 * DAY },
];
const load = async (dir) => ({ ...(await import(pathToFileURL(join(dir, 'server/store.ts')).href)), ...(await import(pathToFileURL(join(dir, 'server/protocol.ts')).href)) });

/** Only its server, which has no packages. */
function released(name) {
  const commit = name ? git('rev-parse', name) : running(git),
    dir = resolve('artifacts/released-board', commit);
  if (!existsSync(join(dir, 'server/store.ts'))) {
    mkdirSync(dir, { recursive: true });
    execFileSync('tar', ['-x'], { cwd: dir, input: execFileSync('git', ['archive', commit, '--', 'server', 'package.json'], { maxBuffer: 64 * 1024 * 1024 }) });
  }
  return { commit, dir };
}

async function turns({ commit, dir }) {
  const [now, was] = [await load('.'), await load(dir)],
    folder = mkdtempSync(join(tmpdir(), 'board-releases-')),
    file = join(folder, 'board.sqlite'),
    vowed = 'VOWS' in was;
  let store;
  const open = ({ Store }) => (store?.close(), (store = new Store(file)));
  const player = (n) => now.disguise('key ' + n);
  /** `judge`: the server that plays the run again, where it is not the one that has taken it in. */
  const play = (n, wave, at, calling = 'sword', vows = [], judge = store) => {
    const run = store.begin(at - HOUR, 'rules');
    store.queue(run, player(n), 'Player ' + n, { wave, points: 1000 * wave, kills: wave, time: 40 * wave }, { rules: 'rules', tape: new Uint8Array([1]), longest: 9999 }, at, null, [calling, ...vows].join('-'));
    judge.settle(run, { calling, ...(vows.length && { vows }), season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} });
  };
  const on = (span, at, calling = null) => store.board(span, null, at, 1, calling).rows.map(({ name, wave }) => name + ': ' + wave);
  try {
    open(was);
    play(1, 10, FIRST - DAY);
    play(1, 8, FIRST + DAY);
    play(2, 9, FIRST + DAY, 'fist');
    // Its boards of Tầng Kiếp, if it has any, may be for everybody alone.
    if (vowed) play(5, 25, FIRST + DAY, 'fist', ['frail']);

    open(now);
    if (vowed) assert.deepEqual([on('sworn-1', FIRST + DAY), on('sworn-1', FIRST + DAY, 'fist'), on('sworn-1', FIRST + DAY, 'sword')], [['Player 5: 25'], ['Player 5: 25'], []]);
    assert.deepEqual(on('all', FIRST + 2 * DAY), ['Player 1: 10', 'Player 2: 9']);
    store.learn(terms, FIRST + 2 * DAY);
    assert.deepEqual(on('term', FIRST + 2 * DAY), ['Player 2: 9', 'Player 1: 8']);
    play(3, 12, FIRST + 3 * DAY);
    // Tầng Kiếp, which the release before may know nothing of: it shows it nowhere, and leaves it as it is.
    play(1, 40, FIRST + 3 * DAY, 'sword', ['frail', 'hunted']);
    play(3, 41, FIRST + 3 * DAY, 'seal', ['frail', 'hunted']);
    const second = () => [null, ...now.CALLINGS].map((calling) => on('sworn-2', FIRST + 3 * DAY, calling));
    assert.deepEqual(second(), [['Player 3: 41', 'Player 1: 40'], ['Player 1: 40'], [], ['Player 3: 41']]);

    // Back to the release before in the middle of the season, and over its end.
    open(was);
    const old = [on('all', FIRST + 4 * DAY), on('week', FIRST + 4 * DAY), on('all', FIRST + 4 * DAY, 'fist')];
    assert.deepEqual(old, [['Player 3: 12', 'Player 1: 10', 'Player 2: 9'], ['Player 3: 12', 'Player 2: 9', 'Player 1: 8'], ['Player 2: 9']]);
    if (vowed) {
      assert.deepEqual(on('sworn-2', FIRST + 4 * DAY), ['Player 3: 41', 'Player 1: 40']);
      play(5, 28, FIRST + 4 * DAY, 'fist', ['frail']);
      play(2, 20, FIRST + 4 * DAY, 'seal', ['frail', 'hunted']);
    }
    if (!('stampOf' in was)) assert.equal(was.isSpan('term'), false);
    play(2, 14, FIRST + 10 * DAY, 'fist');
    play(4, 11, FIRST + 55 * DAY);
    play(4, 30, FIRST + 57 * DAY);
    store.rename(player(1), 'Miên');
    store.remove(player(3));

    open(now);
    // What server/main.ts does when it starts. The first season is over, and has what the other one took in for it.
    store.arrangeTerms(FIRST + 58 * DAY);
    assert.deepEqual(on('term', FIRST + 58 * DAY), ['Player 4: 30']);
    assert.deepEqual(on('term-1', FIRST + 58 * DAY), ['Player 2: 14', 'Player 4: 11', 'Miên: 8']);
    assert.deepEqual(on('term-1', FIRST + 58 * DAY, 'fist'), ['Player 2: 14']);
    // Whoever has left there is gone from here as well, and a new name is the new one everywhere.
    const late = vowed ? ['Player 2: 20'] : [];
    assert.deepEqual(second(), [['Miên: 40', ...late], ['Miên: 40'], [], late]);
    if (vowed) {
      assert.deepEqual([on('sworn-1', FIRST + 58 * DAY), on('sworn-1', FIRST + 58 * DAY, 'fist')], [['Player 5: 28'], ['Player 5: 28']]);

      // Both at once, as for the minutes of a release: this one takes the run in, and the other one is quicker to judge it.
      const beside = new was.Store(file);
      play(4, 30, FIRST + 58 * DAY, 'sword', ['frail'], beside);
      beside.close();
      assert.deepEqual(on('sworn-1', FIRST + 58 * DAY), ['Player 4: 30', 'Player 5: 28']);
      store.fill();
      assert.deepEqual(on('sworn-1', FIRST + 58 * DAY, 'sword'), ['Player 4: 30']);
    }
  } finally {
    store.close();
    rmSync(folder, { recursive: true, force: true });
  }
  console.log('Board ' + commit.slice(0, 7) + ' and this one read what the other has written');
}
for (const name of (process.env.HK_RELEASES ?? '').split(',')) await turns(released(name));
