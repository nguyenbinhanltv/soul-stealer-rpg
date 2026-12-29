/** Fight all five dungeon guardians in a real browser with the keyboard, from the panel to the saved door.
 * Nothing is skipped or shortened. Three browsers side by side need about three minutes, as long as the fights are.
 * HK_FIGHT=palace:0,palace:2 fights only those, from their saved doors. */
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { distance, offset, toward } from '../../src/world/shore.ts';

const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE });
const report = [];
const lanes = [];
/** Tu vi for each guardian of the story difficulty, as in src/world/runs.ts. */
const pay = { kiln: [20, 28], palace: [20, 26, 26] };
/** A swordsman in the middle of the year of play the dungeons were balanced for. */
const build = {
  xp: 108000,
  rootKnown: true,
  mastery: { slash: 960, pierce: 960, crush: 960 },
};
/** As `covers` in src/world/runs.ts, which only a bundler can load. */
const covers = (g, p, margin) => {
  const d = distance(g, p),
    turn = toward(g, p) - g.face,
    along = d * Math.cos(turn);
  if (g.kind !== 'water') return d <= g.reach + margin;
  return along >= -margin && along <= g.reach + margin && Math.abs(d * Math.sin(turn)) <= g.width / 2 + margin;
};
const turns = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI];
/** Out of the signs of the bell and out of its fire, still beside the goal where there is room. */
function footing(ground, p, goal, beside, tick) {
  const hot = (q) => ground.some((g) => g.blow && (tick < g.lands || g.kind === 'fire') && covers(g, q, 0.4)),
    way = toward(goal, p);
  if (!hot(p) && (distance(p, goal) <= beside || !hot(offset(goal, way, beside)))) return goal;
  return turns.map((turn) => offset(goal, way + turn, beside)).find((q) => !hot(q)) ?? offset(p, way, 3);
}
async function prepare(kind, from, to) {
  const guest = await f.server.create((kind === 'kiln' ? 'Lửa Trầm ' : 'Chuông Sương ') + from, {}, [
    'warden',
    'lake',
    ...(kind === 'palace' ? ['kiln'] : []),
  ]);
  await f.db.connection.query(
    `UPDATE world_character SET hero=jsonb_set(jsonb_set(hero||$1::jsonb,'{owned}',hero->'owned'||'["link","focus","sun","coal"]'),
     '{presets,0}',hero->'presets'->0||'{"root":"focus","weapon":"sun","charm":"coal"}') WHERE id=$2`,
    [build, guest.id],
  );
  if (from) {
    const door = { id: randomUUID(), v: 1, kind, hard: false, step: from, seed: 1, members: [guest.id] };
    await f.db.connection.query(
      `UPDATE world_character SET hero=jsonb_set(hero,ARRAY['journey','runs','tickets',$1],$2) WHERE id=$3`,
      [kind, { ...door, expires: Date.now() + 3600000 }, guest.id],
    );
  }
  return { guest, kind, from, to };
}
async function lane({ guest, kind, from, to }) {
  const label = kind === 'kiln' ? 'Lò chìm' : 'Điện Vọng Chuông',
    count = kind === 'kiln' ? 2 : 3;
  const p = await f.play(guest, { width: 1280, height: 720 }),
    keys = p.page.keyboard,
    held = new Set();
  lanes.push(p);
  p.page.setDefaultTimeout(8000);
  const press = (name) => p.page.getByRole('button', { name, exact: true }).click();
  const steer = async (to, reach) => {
    let move = '';
    if (to && distance(to, p.self) > reach) {
      const x = to.x - p.self.x,
        z = to.z - p.self.z;
      if (Math.abs(x) > 0.41 * Math.abs(z)) move += x > 0 ? 'd' : 'a';
      if (Math.abs(z) > 0.41 * Math.abs(x)) move += z > 0 ? 's' : 'w';
    }
    for (const k of [...held])
      if (!move.includes(k)) {
        await keys.up(k);
        held.delete(k);
      }
    for (const k of move)
      if (!held.has(k)) {
        await keys.down(k);
        held.add(k);
      }
  };
  for (let step = from; step <= to; step++) {
    await until(() => !p.frame.run && !p.frame.combat, 'not back at the dock');
    const before = structuredClone(p.hero);
    await press('Đồng hành');
    await press('Tìm nhóm');
    await p.page.getByRole('radio', { name: label, exact: true }).or(p.page.getByRole('button', { name: label, exact: true })).first().click();
    await press(p.hero.journey.runs.tickets[kind] ? 'Tiếp tục một mình' : 'Vào một mình');
    await until(() => p.frame.run?.kind === kind && p.frame.run.step === step, 'no entry to ' + kind + ' ' + step);
    const boss = p.frame.run.boss,
      start = performance.now(),
      phases = [];
    let slash = -99,
      cast = -99,
      low = p.self.hp,
      shield = true;
    const twins = p.frame.areaPreview && kind === 'palace' && step === 1;
    const meters = p.page.locator('.world .boss [role="meter"]');
    let survivor = '';
    // One picture of each thing the floor does, before it works and while it does.
    const seen = new Set();
    await wait(700);
    if (twins) {
      assert.equal(await meters.count(), 2);
      for (const name of ['Hộ đăng tây', 'Hộ đăng đông'])
        assert(await p.page.getByRole('meter', { name, exact: true }).isVisible());
    }
    await p.shot('fight-' + kind + '-' + step + '-shield');
    while (p.frame.run) {
      assert(performance.now() - start < 360000, boss + ' took too long');
      await wait(30);
      const { frame, self } = p,
        run = frame.run;
      if (!run || !self) continue;
      assert(!frame.dead, 'Fell to ' + boss + ' · ' + run.hint);
      low = Math.min(low, self.hp);
      if (run.shield !== shield) {
        shield = run.shield;
        phases.push([Math.round((performance.now() - start) / 1000), run.hint]);
        if (!shield && phases.length === 1) await p.shot('fight-' + kind + '-' + step + '-open');
      }
      if (run.choice) {
        await steer();
        await p.shot('fight-' + kind + '-choice');
        await press('Giữ thuyền').catch((e) => {
          if (p.frame.run?.choice) throw e;
        });
        continue;
      }
      const foes = [...p.slots.values()].filter((a) => a.hp > 0 && a.kind !== 'ronin' && a.id !== p.me);
      if (twins && !survivor && foes.length === 1 && (await meters.count()) === 1) {
        survivor = foes[0].name;
        assert.equal(await meters.getAttribute('aria-label'), survivor);
        await p.shot('fight-palace-1-survivor');
      }
      const foe = foes.find((a) => run.hint.includes(a.name)) ?? foes.sort((a, b) => distance(a, self) - distance(b, self))[0];
      const next = run.shield && run.marks.find((m) => !m.done);
      const to = next || foe;
      if (!to) continue;
      const ground = run.ground ?? [],
        spot = footing(ground, self, to, next ? 0.3 : 1.7, frame.tick);
      await steer(spot, spot !== to ? 0.25 : next ? 0.6 : 1.9);
      for (const g of ground) {
        const stage = g.lands - frame.tick > 0 ? 'sign' : 'on',
          name = [g.blow ? 'bell' : 'lane', g.kind, stage].join('-');
        const settled = stage === 'sign' ? g.lands - frame.tick < 30 : frame.tick - g.lands > 6;
        if (!settled || seen.has(name)) continue;
        seen.add(name);
        await p.shot('fight-' + kind + '-' + step + '-' + name);
      }
      const due = foes
        .filter((a) => a.warn > frame.tick && distance(a, self) <= a.radius + 0.6)
        .map((a) => a.warn - frame.tick)
        .sort((a, b) => a - b);
      // One guard turns one blow. When the other twin strikes right behind it, step through that one.
      const second = due[0] <= 9 && frame.tick - slash <= 26 && frame.tick - slash > 9;
      const atMark = next && distance(next, self) < 1.6;
      if (second && !frame.dash) await keys.press('Space', { delay: 30 });
      else if (due[0] <= 9 && frame.tick - slash > 26) {
        slash = frame.tick;
        await keys.press('j', { delay: 30 });
      } else if (atMark && run.hint.startsWith('Chuông sáng') && frame.tick - slash > 28) {
        slash = frame.tick;
        await keys.press('j', { delay: 30 });
      } else if (!run.shield && !frame.cast && frame.tick - cast > 22) {
        cast = frame.tick;
        await keys.press('e', { delay: 30 });
      }
    }
    await steer();
    if (twins) assert(survivor, 'Missing the surviving guardian’s health bar');
    const seconds = Math.round((performance.now() - start) / 1000);
    await until(() => p.hero.version > before.version && p.hero.xp > before.xp, boss + ' gave nothing');
    const last = step === count - 1,
      ticket = p.hero.journey.runs.tickets[kind];
    assert.equal(p.hero.xp - before.xp, pay[kind][step]);
    assert.equal(p.hero.ash - before.ash, 5);
    if (last) assert(!ticket && p.hero.journey.runs.clears[kind] === 1 && p.hero.quests.includes(kind));
    else assert(ticket.step === step + 1 && ticket.expires - Date.now() > 71 * 3600000);
    const row = { kind, step: step + 1, boss, seconds, low, phases };
    report.push(row);
    console.log(JSON.stringify(row));
    // What he left for the first victory is shown as soon as the fight is behind.
    const lord = step + (kind === 'kiln' ? 0 : 2),
      left = p.page.getByRole('heading', { name: boss + ' để lại cho bạn', exact: true });
    assert(p.hero.journey.relics.won.includes(lord) && !before.journey.relics.won.includes(lord));
    await left.waitFor();
    await wait(700);
    await p.shot('fight-' + kind + '-' + step + '-left');
    await keys.press('Escape');
    await left.waitFor({ state: 'detached' });
  }
  await p.shot('fight-' + kind + '-home-' + to);
}
try {
  const some = process.env.HK_FIGHT?.split(',').map((s) => s.split(':'));
  // All fixtures share a single pg.Client. Seed them in order, then fight concurrently as before.
  const entries = some?.map(([kind, step]) => [kind, +step, +step]) ??
    [['kiln', 0, 1], ['palace', 0, 1], ['palace', 2, 2]];
  const ready = [];
  for (const entry of entries) ready.push(await prepare(...entry));
  await Promise.all(ready.map(lane));
  writeFileSync('artifacts/world-play/fights.json', JSON.stringify(report, null, 1));
  if (!some) console.log('Five guardians beaten with the keyboard, each reward, treasure and saved door settled once');
} catch (e) {
  for (const p of lanes) {
    console.log(p.messages.slice(-5), p.frame?.run, p.self && { x: p.self.x, z: p.self.z, hp: p.self.hp });
    await p.shot('fight-error-' + p.me.slice(0, 4)).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
