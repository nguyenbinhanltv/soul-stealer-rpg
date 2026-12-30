/** A lord of the Tower in the open world, seen by somebody who plays against him: a picture of every blow while it is
 * announced, while it lands and after it, his door on the page, and the way home with what he left behind. It also counts
 * what the page draws for it, which has to stay within the budget of a battle.
 *
 * `--lord=dragon`, `--level=low`, `--small` on a phone, `--hard`, `--party` with three others of all three callings. Without
 * a graphics card add `HK_SOFTWARE=1`. */
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { launch } from './world-browser.mjs';
import { battleBudget } from './world-budget.mjs';
import { lordKinds, lordName, visit } from './world-lord-room.mjs';

const { values } = parseArgs({
  options: {
    lord: { type: 'string', default: 'dragon' },
    level: { type: 'string', default: 'high' },
    small: { type: 'boolean', default: false },
    hard: { type: 'boolean', default: false },
    party: { type: 'boolean', default: false },
    /** Seconds after which it is enough, although he still stands. */
    seconds: { type: 'string', default: '400' },
  },
});
const { lord: kind, level, small, hard, party } = values;
assert(lordKinds.includes(kind), 'No such lord');
const tag = ['lord', kind, level, small && 'small', hard && 'hard', party && 'four'].filter(Boolean).join('-');
/** Counts the draws of each picture. */
function counter() {
  if (location.protocol !== 'http:') return;
  const probe = (window.probe = { calls: 0, draws: [] }),
    gl = WebGL2RenderingContext.prototype;
  for (const key of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = gl[key];
    gl[key] = function (...args) {
      probe.calls++;
      return draw.apply(this, args);
    };
  }
  const tick = () => {
    if (probe.calls) probe.draws.push(probe.calls);
    probe.calls = 0;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const f = await launch({ features: 'all' });
let guests;
try {
  guests = await visit(f, { kind, level, hard, party, small, script: counter, look: (name, p) => p.shot(tag + '-' + name) });
  const { p } = guests,
    seen = new Set(),
    begun = Date.now();
  await p.page.evaluate(() => (window.probe.draws.length = 0));
  const picture = async (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    await p.shot(tag + '-' + name);
  };
  let looking = Promise.resolve();
  const timer = setInterval(() => {
    const run = p.frame?.run?.lord;
    if (!run) return;
    const name = [run.act || run.motion, run.act ? run.motion : ''].filter(Boolean).join('-'),
      goes = run.strokes.find((s) => s.run && p.frame.tick > s.lands + 8 && p.frame.tick < s.ends - 20),
      about = run.strokes.find((s) => s.lands > p.frame.tick && p.frame.tick - s.from > (s.lands - s.from) * 0.6);
    const shot = goes ? name + '-runs' : about ? name + '-shown' : p.frame.tick - run.since > 8 ? name : '';
    if (shot) looking = looking.then(() => picture(shot));
  }, 40);
  while (p.frame.run && Date.now() - begun < values.seconds * 1000) await guests.step();
  clearInterval(timer);
  await looking;
  const draws = (await p.page.evaluate(() => window.probe.draws)).sort((a, b) => a - b),
    draws95 = draws[Math.floor(draws.length * 0.95)],
    { drawBudget, withinDrawBudget } = battleBudget(level, party ? 4 : 1, draws95, 0, 0);
  console.log(tag, Math.round((Date.now() - begun) / 1000) + ' s', [...seen].join(' '), p.messages.slice(-2));
  console.log(tag, 'draws', draws95, 'of', drawBudget, 'in 95 of 100 pictures,', draws.at(-1), 'at the most,', draws.length, 'pictures');
  assert(withinDrawBudget, 'More is drawn than a battle may');
  assert(!p.frame.run, 'He still stands');
  await p.page.waitForTimeout(1500);
  await p.shot(tag + '-after');
  assert(p.messages.some((m) => m.includes(lordName(kind))), 'Not a word about him');
} finally {
  await guests?.stop();
  await f.stop();
}
