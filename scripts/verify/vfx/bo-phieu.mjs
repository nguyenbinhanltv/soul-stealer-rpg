// Chia ảnh cho giám khảo mù và đếm phiếu, theo luật của https://github.com/fatih/grok-5-gamedev (method/blind-votes.md).
//
//   node bo-phieu.mjs chia --cu <thư mục> --moi <thư mục> --ra <thư mục mới> [--giam-khao 3]
//   node bo-phieu.mjs dem  --ra <thư mục> [--luat thuong|hoa]
//
// Ảnh cũ và mới cùng tên: <loại-cảnh>.<hạt>.png. Mỗi giám khảo chỉ được đưa thư mục gkN của mình, và ghi phieu.txt vào đó:
//   01 | A, B hoặc same | low hoặc high | lỗi ở A, B, both hoặc none | lý do
// Khóa nằm ở <ra>.khoa.json, ngoài các thư mục của giám khảo. Không đưa đường dẫn đó cho họ.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { extname, join, resolve } from 'node:path';

const [what, ...rest] = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = rest.indexOf(`--${name}`);
  if (at >= 0 && rest[at + 1]) return rest[at + 1];
  if (fallback !== undefined) return fallback;
  throw new Error(`Thiếu --${name}`);
};
const shuffled = (all) => {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** The pictures in which nothing has changed: no point of them is off by more than the noise of two runs. There is nothing to choose between. */
function unchanged(old, fresh, names) {
  const look = `import sys, os
from PIL import Image, ImageChops
a, b, *names = sys.argv[1:]
for n in names:
    d = ImageChops.difference(Image.open(os.path.join(a, n)).convert('L'), Image.open(os.path.join(b, n)).convert('L')).histogram()
    if not sum(d[13:]): print(n)`;
  const { status, stdout, stderr } = spawnSync('python', ['-c', look, old, fresh, ...names], { encoding: 'utf8' });
  if (status) throw new Error(`Không so được ảnh, cần Python với Pillow: ${stderr}`);
  return stdout.split(/\r?\n/).filter(Boolean);
}

if (what === 'chia') {
  const old = resolve(arg('cu'));
  const fresh = resolve(arg('moi'));
  const out = resolve(arg('ra'));
  const judges = Number(arg('giam-khao', '3'));
  if (!(judges >= 3)) throw new Error('Cần ít nhất 3 giám khảo');
  if (existsSync(out)) throw new Error(`${out} đã có, hãy chọn thư mục mới`);
  const pictures = (dir) => readdirSync(dir).filter((name) => /\.(png|jpe?g|webp)$/i.test(name)).sort();
  const all = pictures(old);
  const lost = [...all.filter((n) => !pictures(fresh).includes(n)), ...pictures(fresh).filter((n) => !all.includes(n))];
  if (lost.length) throw new Error(`Không đủ cặp: ${lost.join(', ')}`);
  const still = unchanged(old, fresh, all);
  const names = all.filter((n) => !still.includes(n));
  if (still.length) console.log(`Không đổi, không vào phiếu: ${still.join(', ')}`);
  if (names.length < 6) throw new Error(`Chỉ có ${names.length} cặp; nên có khoảng 10`);
  const twin = names[randomInt(names.length)];
  // Half of the pairs have the new picture on side A, so that a judge who always takes one side gives himself away.
  const newOnA = new Map(shuffled(names).map((name, i) => [name, i % 2 === 0]));
  const key = { old, fresh, judges: {} };
  for (let j = 1; j <= judges; j++) {
    const dir = join(out, `gk${j}`);
    mkdirSync(dir, { recursive: true });
    key.judges[`gk${j}`] = shuffled([...names, null]).map((name, i) => {
      const pair = String(i + 1).padStart(2, '0');
      const a = name === null ? 'twin' : newOnA.get(name) === (j % 2 === 1) ? 'new' : 'old';
      const from = (side) => join(side === 'new' ? fresh : old, name ?? twin);
      const b = a === 'twin' ? 'twin' : a === 'new' ? 'old' : 'new';
      const ext = extname(name ?? twin);
      copyFileSync(from(a), join(dir, `${pair}-A${ext}`));
      copyFileSync(from(b), join(dir, `${pair}-B${ext}`));
      return { pair, name, scene: name?.split('.')[0] ?? null, a, b };
    });
  }
  writeFileSync(`${out}.khoa.json`, JSON.stringify(key, null, 1));
  console.log(`${names.length} cặp và một cặp giống hệt nhau, chia cho ${judges} giám khảo ở ${out}`);
} else if (what === 'dem') {
  const out = resolve(arg('ra'));
  const rule = arg('luat', 'thuong');
  if (!['thuong', 'hoa'].includes(rule)) throw new Error('--luat là thuong hoặc hoa');
  const key = JSON.parse(readFileSync(`${out}.khoa.json`, 'utf8'));
  const scenes = {};
  const perJudge = {};
  const flaws = { old: 0, new: 0 };
  let fooled = 0;
  for (const [judge, pairs] of Object.entries(key.judges)) {
    const votes = new Map();
    for (const line of readFileSync(join(out, judge, 'phieu.txt'), 'utf8').split(/\r?\n/)) {
      const [pair, side, sure, flaw, ...why] = line.split('|').map((part) => part.trim());
      if (!/^\d+$/.test(pair ?? '')) continue;
      if (!/^(a|b|same)$/i.test(side ?? '')) throw new Error(`${judge}, cặp ${pair}: "${side}" không phải A, B hoặc same`);
      votes.set(pair.padStart(2, '0'), { side: side.toLowerCase(), sure: sure?.toLowerCase(), flaw: flaw?.toLowerCase(), why: why.join(' | ') });
    }
    const missing = pairs.filter(({ pair }) => !votes.has(pair));
    if (missing.length) throw new Error(`${judge} chưa chấm cặp ${missing.map((p) => p.pair).join(', ')}`);
    const tally = { new: 0, old: 0, same: 0, a: 0, b: 0, rows: [] };
    for (const each of pairs) {
      const vote = votes.get(each.pair);
      if (each.name === null) {
        if (vote.side !== 'same' && vote.sure === 'high') fooled++;
        continue;
      }
      const choice = vote.side === 'same' ? 'same' : each[vote.side];
      tally[choice]++;
      if (vote.side !== 'same') tally[vote.side]++;
      tally.rows.push({ ...each, choice, ...vote });
    }
    const sided = tally.a + tally.b;
    tally.dropped = sided >= 5 && Math.max(tally.a, tally.b) / sided >= 0.9;
    perJudge[judge] = tally;
  }
  const counted = Object.entries(perJudge).filter(([, t]) => !t.dropped);
  const sum = { new: 0, old: 0, same: 0 };
  for (const [, t] of counted)
    for (const row of t.rows) {
      sum[row.choice]++;
      (scenes[row.scene] ??= { new: 0, old: 0, same: 0 })[row.choice]++;
      for (const side of ['a', 'b']) if (row.flaw === side || row.flaw === 'both') flaws[row[side]]++;
    }
  const all = sum.new + sum.old + sum.same;
  const won = counted.filter(([, t]) => t.new > t.old).length;
  const losing = Object.entries(scenes).filter(([, s]) => s.old > s.new).map(([name]) => name);
  const again = [];
  if (counted.length < 3) again.push(`chỉ còn ${counted.length} giám khảo sau khi loại người luôn chọn một bên`);
  if (fooled * 2 >= Object.keys(perJudge).length) again.push(`${fooled} giám khảo chắc chắn về cặp giống hệt nhau`);
  const keep = rule === 'hoa' ? sum.old * 3 < all && !losing.length : sum.new * 3 > all * 2 && won * 2 > counted.length && !losing.length;
  for (const [judge, t] of Object.entries(perJudge)) console.log(`${judge}: mới ${t.new}, cũ ${t.old}, như nhau ${t.same}${t.dropped ? ' (LOẠI: luôn chọn một bên)' : ''}`);
  for (const [scene, s] of Object.entries(scenes)) console.log(`cảnh ${scene}: mới ${s.new}, cũ ${s.old}, như nhau ${s.same}`);
  console.log(`tổng: mới ${sum.new}, cũ ${sum.old}, như nhau ${sum.same}; lỗi thấy ở bản mới ${flaws.new} lần, bản cũ ${flaws.old} lần`);
  for (const [judge, t] of counted) for (const row of t.rows) if (row.choice === 'old') console.log(`thua: ${row.name} (${judge}, ${row.sure}) ${row.why}`);
  console.log(again.length ? `CHẤM LẠI: ${again.join('; ')}` : keep ? 'GIỮ bản mới' : `BỎ bản mới${losing.length ? `, thua ở cảnh: ${losing.join(', ')}` : ''}`);
} else {
  console.log('Dùng: bo-phieu.mjs chia | dem. Xem đầu tệp.');
  process.exitCode = 1;
}
