/** Sheets of eight moments, whole frames from the camera of the game, of blows and skills in all three modes, for the blind vote:
 *   node scripts/verify/vfx/chup.mjs --ra DIR --chieu sword:issen,fist:quake [--goc artifacts/vfx/moc] [--che-do mo,thap,dau] [--them] [--song-song 3]
 * --goc: the checkout to draw with, this one if it is left out. --them: other seeds, seasons and bodies than the usual ones.
 * sword:out is the end of the wheel, in the arena alone: there it turns on long after the other sheet is over.
 * Writes DIR/<play>-<mode>.<variant>.jpg, as bo-phieu.mjs wants them. Same names for every checkout. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, here = resolve(import.meta.dirname);
const out = resolve(arg('ra')), root = resolve(arg('goc', '.')), modes = arg('che-do', 'mo,thap,dau').split(','), more = process.argv.includes('--them'), many = Math.min(4, +arg('song-song', 3)), port = +arg('cong', 5830);
if (!existsSync(join(root, 'src/render'))) throw new Error(root + ' is no checkout of the game');
/** What the arena calls the plays of the other two modes. */
const whos = more ? ['own2', 'other2'] : ['own', 'other'];
const DUEL = { sword: { cuts: 'cut', q: 'moon', cast: 'flyblade', wheel: 'wheel', out: 'wheel_out', issen: 'issen' }, fist: { cuts: 'punch', q: 'thunder', ward: 'ward', quake: 'quake', thrust: 'chain_thrust', push: 'chain_push', whirl: 'chain_whirl' }, seal: { cuts: 'stroke', q: 'star', wind: 'array', wind_f: 'unseal', gwind_f: 'grand' } };
const MO = more ? [['camp', 'female'], ['snow', 'male'], ['spring', 'female']] : [['spring', 'male'], ['camp', 'male'], ['snow', 'female']], THAP = more ? [['summer', 'female', 11, 6], ['winter', 'male', 12, 0], ['autumn', 'female', 13, 0]] : [['spring', 'male', 3, 0], ['autumn', 'female', 4, 0], ['winter', 'male', 5, 6]];
const by = {}; for (const one of arg('chieu').split(',')) { const [c, p] = one.split(':'); (by[c] ??= []).push(p); }
const wip = join(out, '.dang-chup'); mkdirSync(wip, { recursive: true });
const jobs = [];
for (const [c, plays] of Object.entries(by)) {
  const only = [...new Set(plays.map((p) => p.replace(/_f$/, '')))].join();
  if (modes.includes('mo')) jobs.push({ tag: `mo ${c}`, c, mode: 'mo', plays, a: ['mo.mjs', join(wip, `mo-${c}`), c, 'male', '--ca', '--only', only, '--bien', MO.map((v) => v.join('-')).join()] });
  if (modes.includes('thap')) jobs.push({ tag: `thap ${c}`, c, mode: 'thap', plays, a: ['thap.mjs', join(wip, `thap-${c}`), c, 'male', '--ca', '--only', only, '--bien', THAP.map((v) => v.join('-')).join()] });
  const duel = plays.map((p) => DUEL[c][p]).filter(Boolean);
  if (modes.includes('dau') && duel.length) jobs.push({ tag: 'dau ' + c, mode: 'dau', c, plays, a: ['dau.mjs', '--ca', join(wip, 'dau-' + c), '--size', '1920x1080', '--who', whos.join(), '--skills', duel.join()] });
}
let next = 0, failed = 0; const began = Date.now();
await Promise.all(Array.from({ length: many }, async (_, lane) => {
  for (let job; (job = jobs[next++]); ) {
    const said = await new Promise((go) => { let all = ''; const p = spawn(process.execPath, [join(here, job.a[0]), ...job.a.slice(1), '--port', String(port + lane)], { cwd: root }); p.stdout.on('data', (d) => (all += d)); p.stderr.on('data', (d) => (all += d)); p.on('close', (code) => go({ code, all })); });
    let got = 0;
    if (job.mode === 'dau') { const dir = join(wip, 'dau-' + job.c); for (const p of job.plays) for (const who of whos) { const f = join(dir, `dau-${who}-${DUEL[job.c][p]}.jpg`); if (existsSync(f)) renameSync(f, join(out, `${job.c}_${p}-dau.${who}.jpg`)), got++; } }
    else for (const f of readdirSync(wip).filter((n) => n.startsWith(`${job.mode}-${job.c}.`))) { const [, variant, p] = f.split('.'); if (!job.plays.includes(p)) rmSync(join(wip, f)); else renameSync(join(wip, f), join(out, `${job.c}_${p}-${job.mode}.${variant}.jpg`)), got++; }
    // A play of which nothing but standing about was seen has not begun.
    const acts = {}; for (const [, p, act] of said.all.matchAll(/^\s+(\w+): (\w+) ×/gm)) (acts[p] ??= new Set()).add(act);
    const still = job.plays.filter((p) => acts[p] && [...acts[p]].every((a) => /idle|run|walk/.test(a)));
    const bad = said.code !== 0 || !got || still.length > 0 || /Page:|shader|Error/i.test(said.all); failed += bad ? 1 : 0;
    console.log(bad ? 'HỎNG' : 'xong', job.tag, got, 'tờ', bad ? (still.length ? 'không ra chiêu: ' + still.join() : said.all.slice(0, 600)) : '');
  }
}));
rmSync(wip, { recursive: true, force: true });
console.log(`${readdirSync(out).filter((n) => n.endsWith('.jpg')).length} tờ ở ${out}, ${Math.round((Date.now() - began) / 1000)} s${failed ? `, ${failed} lần chụp hỏng` : ''}`);
process.exit(failed ? 1 : 0);
