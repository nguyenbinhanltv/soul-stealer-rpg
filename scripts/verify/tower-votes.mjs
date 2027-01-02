/** Pictures for blind votes over the foes of the Tower: whole frames from the game's own camera, without HUD, eight moments of one blow on a sheet with their times.
 * Two builds run with the same list give pairs that differ in nothing but what was changed, and nothing on a sheet says which build it shows.
 *   node scripts/verify/tower-votes.mjs --group common|fights|arts|spent|who|clear|blood|covered|leaps|dark|webs|fires|elites|crafts|sweeps|snows|plunges|rests|lords --web <build> --out <folder> [--only husk,wave] [--seeds 2] [--many 6] [--quality high] [--try=-flag]
 * With --seeds 2 the same scenes come with other seeds and seasons, for a judge's second look; with --many 6 each comes six times. Files are called <scene>.<seed>.png.
 * How a vote is run stands in TOWER_ENTITIES_LOOP_STATE.md. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { stageOf } from './tower-stage.mjs';

const text = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({
  options: { group: text('common'), web: text('dist'), out: text('artifacts/votes/new'), only: text(''), seeds: text('1'), many: text('1'), quality: text('high'), try: text(''), pages: text('2') },
});

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
/** Who does what: a blow by its name, a work of a workshop, an elite by its trait, or a fight on a floor with the sword on its own. */
const GROUPS = {
  common: [
    { scene: 'husk', blow: 'claw' },
    { scene: 'wisp', blow: 'bolt' },
    { scene: 'kasa', blow: 'rush' },
    { scene: 'brute', blow: 'slam' },
    { scene: 'toad', blow: 'pounce' },
    { scene: 'spider', blow: 'pounce' },
    { scene: 'mada', blow: 'grasp' },
    { scene: 'gate', blow: 'exhale' },
    { scene: 'fight', floor: 4 },
    { scene: 'fight', floor: 13 },
  ],
  fights: [
    { scene: 'low', floor: 2 },
    { scene: 'low', floor: 3 },
    { scene: 'low', floor: 4 },
    { scene: 'middle', floor: 11 },
    { scene: 'middle', floor: 12 },
    { scene: 'middle', floor: 13 },
    { scene: 'high', floor: 21 },
    { scene: 'high', floor: 22 },
    { scene: 'high', floor: 23 },
    { scene: 'husk', blow: 'claw' },
    { scene: 'wisp', blow: 'bolt' },
  ],
  // The art of the warden belongs to the season.
  arts: ['spring', 'summer', 'autumn', 'winter'].map((season) => ({ scene: season, kind: 'warden', blow: 'art', phase: 2, season })),
  // What is left where nobody is in danger any more, and the shades, who have a colour of their own.
  spent: [
    { scene: 'cleave', kind: 'warden', blow: 'cleave' },
    { scene: 'reap', kind: 'rival', blow: 'reap', phase: 2 },
    { scene: 'shade', kind: 'husk', trait: 'shade' },
    { scene: 'shade', kind: 'toad', trait: 'shade' },
    { scene: 'shade', kind: 'brute', trait: 'shade' },
  ],
  // Who of them is about to strike, by day. Where everybody stands is written beside the folder.
  who: [2, 3, 4, 11, 12].map((floor) => ({ scene: 'who', floor, warned: true, least: 4 })),
  // The same under a clear sky in all four seasons: brown leaves and moss are darker than summer stone and snow.
  clear: [[3, 'autumn'], [11, 'autumn'], [13, 'autumn'], [21, 'autumn'], [2, 'spring'], [4, 'spring'], [12, 'spring'], [22, 'spring'], [3, 'summer'], [12, 'summer'], [21, 'summer'], [4, 'winter'], [11, 'winter'], [22, 'winter']]
    .map(([floor, season]) => ({ scene: season, floor, season, omen: null, warned: true, least: 3 })),
  // Under the red moon, where the floor is darker and the warnings have red water round them.
  blood: [[3, 'autumn'], [12, 'spring'], [13, 'summer'], [21, 'winter']].map(([floor, season]) => ({ scene: season === 'summer' || season === 'winter' ? 'moon-pale' : 'moon', floor, season, omen: 'blood', warned: true, least: 3 })),
  // Whenever somebody large comes between him and the camera.
  covered: [
    { scene: 'covered', floor: 11, covered: true },
    { scene: 'covered', floor: 12, covered: true },
    { scene: 'covered', floor: 13, covered: true },
    { scene: 'covered', floor: 14, covered: true },
    { scene: 'covered', floor: 21, covered: true },
    { scene: 'covered', floor: 22, covered: true },
  ],
  // Whenever somebody in a crowd is about to come down somewhere else than where he stands.
  leaps: [3, 4, 11, 12, 13, 14, 21, 22].map((floor) => ({ scene: 'leap', floor, leaps: true, least: 4 })),
  // Where the sun or the moon is weak. Each blow in the middle of its warning, and as it falls.
  dark: [
    { scene: 'rain', floor: 4, omen: 'storm', warned: true },
    { scene: 'rain', floor: 12, omen: 'storm', warned: true },
    { scene: 'rain', floor: 22, omen: 'storm', warned: true },
    { scene: 'eclipse', floor: 3, omen: 'eclipse', warned: true },
    { scene: 'eclipse', floor: 11, omen: 'eclipse', warned: true },
    { scene: 'eclipse', floor: 13, omen: 'eclipse', warned: true },
    { scene: 'eclipse', floor: 23, omen: 'eclipse', warned: true },
  ],
  // She spins at the same time as she would leap, so the red has to tell one from the other.
  webs: [
    { scene: 'spin', kind: 'spider', blow: 'spin' },
    { scene: 'spider', blow: 'pounce' },
  ],
  fires: [
    { scene: 'wisp', blow: 'bolt' },
    { scene: 'warden', blow: 'barrage' },
    { scene: 'giant', blow: 'spit', phase: 2 },
    { scene: 'fox', blow: 'fires' },
  ],
  elites: [
    { scene: 'aegis', kind: 'husk', trait: 'aegis' },
    { scene: 'aegis', kind: 'brute', trait: 'aegis' },
    { scene: 'aegis', kind: 'spider', trait: 'aegis' },
    { scene: 'volatile', kind: 'husk', trait: 'volatile' },
    { scene: 'volatile', kind: 'brute', trait: 'volatile' },
    { scene: 'volatile', kind: 'kasa', trait: 'volatile' },
    { scene: 'shade', kind: 'husk', trait: 'shade' },
    { scene: 'shade', kind: 'toad', trait: 'shade' },
    { scene: 'shade', kind: 'brute', trait: 'shade' },
  ],
  crafts: ['marten', 'brush-elite', 'painter', 'fan', 'beetle-elite', 'potter', 'buffalo-elite', 'jester', 'master', 'stork-elite', 'strongman', 'keeper'].map((role) => ({ scene: role.split('-')[0], role })),
  // The one blow that goes over the whole ground, as he is and once he rages.
  sweeps: [{ scene: 'sweep', kind: 'giant', blow: 'sweep' }, { scene: 'sweep', kind: 'giant', blow: 'sweep', phase: 2 }],
  // His ink on snow, where all the others have less of it.
  snows: [{ scene: 'snow', kind: 'giant', blow: 'sweep', season: 'winter' }, { scene: 'snow', kind: 'giant', blow: 'sweep', phase: 2, season: 'winter' }],
  // What his body does once the head is under: eight moments close together, for a thing that does not move shows only so.
  plunges: [{ scene: 'plunge', kind: 'dragon', blow: 'breach', after: [34, 44, 50, 56, 62, 68, 76, 84] }],
  // She hangs her tails out and then rests, so that one sees her light between two blows.
  rests: [{ scene: 'rest', kind: 'fox', blow: 'lash' }],
  lords: [
    { scene: 'warden', blow: 'cleave' },
    { scene: 'warden', blow: 'art', phase: 2 },
    { scene: 'rival', blow: 'cut' },
    { scene: 'rival', blow: 'reap', phase: 2 },
    { scene: 'dragon', blow: 'bite' },
    { scene: 'dragon', blow: 'breach' },
    { scene: 'giant', blow: 'sweep' },
    { scene: 'giant', blow: 'palm', phase: 2 },
    { scene: 'fox', blow: 'lash' },
    { scene: 'fox', blow: 'pounce' },
  ],
};

/** Lives in the page, beside `tools`. */
function films() {
  const { app, sim } = window.__HON_KIEM__, t = window.tools;
  const STILL = ['idle', 'move', 'windup'];
  let salt = 0;
  /** One tick. Chance begins anew with each, so that an effect of one build that asks for more numbers does not stir the petals of the other. */
  const step = async (drawn) => {
    t.seed(salt + sim.state.tick * 7919);
    await t.step(drawn);
  };
  /** Everybody on the picture, in its own pixels from the left and from the top: where the head is, where the feet are, and what they do. */
  const places = () => {
    const { camera } = app;
    const on = (x, y, z) => { const v = camera.position.clone().set(x, y, z).project(camera); return [Math.round((v.x + 1) * 384), Math.round((1 - v.y) * 216)]; };
    return sim.state.enemies.filter((e) => e.anim !== 'death').map((e) => ({ id: e.id, kind: e.kind, anim: e.anim, attack: e.attack, head: on(e.x, e.y + e.height, e.z), feet: on(e.x, e.y, e.z) }));
  };
  const shot = (words) => ({ picture: t.look(), words, places: places() });
  const near = (marks, tick) => marks.some(([at]) => at >= tick && at - tick < 6);
  const spread = (from, lasts) => [1, Math.max(4, lasts * 0.25), Math.max(8, lasts * 0.6), lasts + 2, lasts + 12, lasts + 40].map((n) => from + Math.round(n));
  const time = (ticks) => `${ticks < 0 ? '−' : '+'}${(Math.abs(ticks) / 60).toFixed(2)} s`;
  window.films = {
    async blow(o) {
      const { player } = sim.state;
      const begin = async () => { salt = o.seed; await t.begin({ ...o, kind: o.kind ?? o.scene }); };
      const foe = () => t.foe(o.kind ?? o.scene);
      await begin();
      let windup = 0, hit = 0, lasts = 0;
      for (let before = ''; !hit && sim.state.tick < 60 * 60; ) {
        sim.state.player.autoSlash = false;
        sim.step(t.idle);
        sim.drainEvents();
        const it = foe();
        if (!it) break;
        const now = `${it.anim}:${it.attack}`;
        if (now !== before && it.attack === o.blow) {
          if (it.anim === 'windup') windup = sim.state.tick;
          if (it.anim === 'attack') [hit, lasts] = [sim.state.tick, Math.round(it.animDuration * 60)];
        }
        before = now;
      }
      if (!hit) throw Error(`${o.scene} never did ${o.blow}`);
      windup ||= hit - 30;
      const marks = (o.after?.map((n) => hit + n) ?? [windup + Math.round((hit - windup) * 0.4), hit - 3, ...spread(hit, lasts)]).map((at) => [at, time(at - hit)]);
      await begin();
      const tiles = [];
      // Every other seed they step out of the way as the blow falls, as a player would.
      const way = Math.atan2(player.x - foe().x, player.z - foe().z) + 1.4;
      while (sim.state.tick < marks.at(-1)[0]) {
        const next = sim.state.tick + 1;
        if (o.dodge && next > hit - 8 && next <= hit) Object.assign(sim.state.player, { x: sim.state.player.x + Math.sin(way) * 0.32, z: sim.state.player.z + Math.cos(way) * 0.32 });
        await step(near(marks, next));
        const mark = marks.find(([at]) => at === sim.state.tick);
        if (mark) tiles.push(shot(mark[1]));
      }
      return tiles;
    },

    async elite(o) {
      salt = o.seed;
      await t.begin(o);
      const { enemies, player } = sim.state;
      enemies.length = 0;
      Object.assign(player, { x: 0, z: 3.4, facing: Math.PI });
      const id = sim.debug.spawn(o.kind, 0, -1.2, o.trait), it = () => sim.state.enemies.find((e) => e.id === id);
      for (const [x, z] of [[-2.4, -2.2], [2.5, -2], [0.4, -3.6]]) sim.debug.spawn('husk', x, z);
      const hold = () => {
        sim.state.telegraphs = sim.state.telegraphs.filter(({ ownerId }) => !sim.state.enemies.some((e) => e.id === ownerId));
        for (const e of sim.state.enemies) if (STILL.includes(e.anim)) Object.assign(e, { anim: 'idle', attack: null, animTime: 0, animDuration: 0, rest: 9, vx: 0, vz: 0 });
      };
      const tiles = [];
      let gone = 0;
      const wait = async (ticks, words, held = true) => {
        for (let i = 0; i < ticks; i++) { await step(i > ticks - 7); if (held) hold(); }
        gone += ticks;
        tiles.push(shot(words ?? time(gone)));
      };
      await wait(90, 'stands');
      await wait(50, 'stands');
      gone = 0;
      if (o.trait === 'shade') {
        Object.assign(it(), { slipRest: 0, x: 0, z: -3, px: 0, pz: -3 });
        for (let i = 0; i < 400 && it()?.anim !== 'slip'; i++) { await step(false); if (it() && it().anim !== 'slip') Object.assign(it(), { rest: 0, slipRest: 0 }); }
        for (const ticks of [6, 10, 20, 22, 14, 14]) await wait(ticks, undefined, false);
      } else {
        const foe = it();
        foe.hp = 1;
        Object.assign(player, { x: foe.x, z: foe.z + 1.5, facing: Math.PI });
        for (let i = 0; i < 240 && it() && it().anim !== 'death'; i++) { sim.state.player.autoSlash = true; t.seed(salt + sim.state.tick * 7919); app.frame(1 / 60, false); }
        Object.assign(player, { x: 0, z: 5 });
        for (const ticks of o.trait === 'aegis' ? [2, 6, 10, 16, 30, 40] : [20, 36, 18, 6, 8, 40]) await wait(ticks);
      }
      return tiles;
    },

    async craft(o) {
      const [role, elite] = o.role.split('-');
      const site = Object.entries({ paper: ['marten', 'brush', 'painter'], kiln: ['fan', 'beetle', 'potter'], puppet: ['buffalo', 'jester', 'master'], drum: ['stork', 'strongman', 'keeper'] }).find(([, all]) => all.includes(role))[0];
      const lord = ['painter', 'potter', 'master', 'keeper'].includes(role);
      salt = o.seed;
      t.seed(salt);
      app.start();
      await t.turn(o.season);
      let id = 0;
      for (const stage of lord ? [5] : elite ? [4] : [3, 2, 4, 1]) {
        if (id) break;
        app.startWorkshop({ site, step: stage, biome: o.season, calling: 'sword', seed: o.seed });
        sim.debug.setInvulnerable(true);
        for (let i = 0; i < 1500 && !id; i++) {
          await step(i % 120 === 119);
          id = sim.state.enemies.find((e) => e.workshopRole === role && !!e.workshopElite === !!elite && e.anim !== 'spawn')?.id ?? 0;
        }
      }
      if (!id) throw Error('Nobody of that role came');
      const it = () => sim.state.enemies.find((e) => e.id === id);
      const alone = async (drawn) => {
        await step(drawn);
        const { enemies, player } = sim.state;
        for (let i = enemies.length; i--; ) if (enemies[i].id !== id) enemies.splice(i, 1);
        player.hp = player.maxHp;
        if (it()) it().hp = Math.max(it().hp, it().maxHp * 0.9);
      };
      for (let i = 0; i < 2400; i++) {
        await alone(i % 30 === 0);
        const cast = it()?.anim === 'windup' && it().animTime < 0.05 && sim.state.workshop.casts.find((c) => c.owner === id);
        if (!cast) continue;
        const lasts = cast.due - sim.state.workshop.clock;
        const marks = [Math.round(lasts * 0.4), lasts - 3, ...[1, 5, 11, 20, 34, 56].map((n) => lasts + n)].map((at) => [at, time(at - lasts)]), tiles = [];
        for (let tick = 1; tick <= marks.at(-1)[0]; tick++) {
          await alone(near(marks, tick));
          const mark = marks.find(([at]) => at === tick);
          if (mark) tiles.push(shot(mark[1]));
        }
        return tiles;
      }
      throw Error('It never struck');
    },

    /** As it is played: the sword strikes on its own, and of four blows of theirs two moments each are kept. */
    async fight(o) {
      salt = o.seed;
      t.seed(salt);
      app.start();
      sim.startRun({ seed: o.seed, biome: o.season });
      await t.turn(o.season);
      sim.debug.gotoWave(o.floor);
      if (o.omen !== undefined) sim.debug.omen(o.omen);
      sim.debug.setInvulnerable(true);
      const tiles = [], due = [];
      let first = 0;
      for (let tick = 1; tiles.length < 8 && tick < 3600; tick++) {
        t.seed(salt + sim.state.tick * 7919);
        // The last five hold out, for a quiet floor says nothing.
        const { enemies } = sim.state;
        if (enemies.length <= 5) for (const e of enemies) e.hp = Math.max(e.hp, e.maxHp * 0.4);
        sim.state.player.autoSlash = true;
        app.frame(1 / 60, due.some((at) => at >= tick && at - tick < 6));
        // Each time somebody strikes: the blow, and what is left of it. Not of the same crowd again and again.
        const strikes = (anim, from, to) => enemies.some((e) => e.anim === anim && e.attack !== 'bolt' && e.animTime >= from * e.animDuration && e.animTime < to * e.animDuration + 0.02);
        if (o.covered) {
          const { player } = sim.state;
          const covers = enemies.some((e) => ['toad', 'brute', 'warden', 'spider'].includes(e.kind) && !['spawn', 'death'].includes(e.anim) && Math.abs(e.x - player.x) < e.radius && e.z > player.z && e.z - player.z < 2.4);
          if (tick > 200 && covers && !due.some((at) => at > tick - 40)) due.push(tick + 8, tick + 30);
        } else if (o.leaps) {
          const leaps = sim.state.telegraphs.some((t) => t.shape === 'circle' && t.time >= t.duration * 0.5 && enemies.some((e) => e.id === t.ownerId && Math.hypot(e.x - t.x, e.z - t.z) > t.radius + e.radius + 0.9));
          if (tick > 240 && enemies.length >= o.least && leaps && !due.some((at) => at > tick - 50)) due.push(tick + 1, tick + 24);
        } else if (tick > 240 && enemies.length >= (o.least ?? 3) && !due.some((at) => at > tick - 14)) {
          if (o.warned ? strikes('windup', 0.6, 0.6) : enemies.some((e) => e.anim === 'attack' && e.animTime < 0.02)) due.push(...(o.warned ? [tick + 1, tick + 20] : [tick + 6, tick + 22]));
        }
        if (due.includes(tick)) tiles.push(shot(time(tick - (first ||= tick))));
      }
      if (tiles.length < 8) throw Error('The floor was empty before there were eight moments');
      return tiles;
    },

    /** Two in a row, four rows, each with its time. */
    sheet(tiles, [w, h]) {
      const sheet = document.createElement('canvas'), ctx = sheet.getContext('2d');
      sheet.width = w * 2 + 4;
      sheet.height = (h + 4) * Math.ceil(tiles.length / 2) - 4;
      ctx.font = '16px sans-serif';
      tiles.forEach(({ picture, words }, i) => {
        const x = (i % 2) * (w + 4), y = Math.floor(i / 2) * (h + 4);
        ctx.drawImage(picture, x, y, w, h);
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.fillRect(x, y, ctx.measureText(words).width + 12, 22);
        ctx.fillStyle = '#fff';
        ctx.fillText(words, x + 6, y + 16);
      });
      return sheet.toDataURL('image/png');
    },
  };
}

mkdirSync(values.out, { recursive: true });
const round = +values.seeds, only = values.only ? values.only.split(',') : null;
/** Seeds nobody chose: they come from the name of the scene, its place and the number of the round. */
const seedOf = (words) => [...words].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 17) % 9000 + 1000;
const jobs = Array.from({ length: +values.many }, (_, k) => round + k)
  .flatMap((round) => GROUPS[values.group].map((each, i) => ({ ...each, seed: seedOf(`${values.group}${i}:${round}`), season: each.season ?? SEASONS[(i + round) % 4], dodge: (i + round) % 2 === 0, phase: each.phase ?? 1 })))
  .filter(({ scene }) => !only || only.includes(scene));
const stage = await stageOf({ web: values.web, width: 1280, height: 720, quality: values.quality, tries: values.try });
const { broken } = stage, told = [];
await Promise.all(
  Array.from({ length: Math.min(jobs.length, +values.pages) }, async () => {
    const page = await stage.open();
    await page.evaluate(films);
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const how = job.blow ? 'blow' : job.trait ? 'elite' : job.role ? 'craft' : 'fight', name = `${job.scene}.${job.seed}`;
      try {
        const { sheet, places } = await page.evaluate(async ({ job, how }) => { const tiles = await window.films[how](job); return { sheet: window.films.sheet(tiles, [768, 432]), places: tiles.map((tile) => tile.places) }; }, { job, how });
        writeFileSync(`${values.out}/${name}.png`, Buffer.from(sheet.split(',')[1], 'base64'));
        told.push({ name, ...job, ...(job.least && { places }) });
      } catch (error) {
        broken.push(`${name}: ${error.message.split('\n')[0]}`);
      }
    }
    await page.context().close();
  }),
);
await stage.close();
// Beside the folder and not in it, where a judge would read it.
writeFileSync(`${values.out}.${values.group}.json`, JSON.stringify(told, null, 1));
console.log(`${told.length} sheets in ${values.out}`);
assert.deepEqual(broken, []);
