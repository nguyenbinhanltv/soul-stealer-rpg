import { freeSpot } from '../arena';
import { strikeEnemy } from '../combat';
import { PLAYER } from '../config';
import { interrupt, isAlive } from '../enemies/common';
import { Math } from '../exact';
import { length, removeWhere } from '../math';
import type { PlayerInput, SimState } from '../types';
import { strikePlayer } from '../vitals';
import { findEnemy, type Enemy, type World } from '../world';
import { beatSpot, firstLesson, lockLead, railPath, railPivot } from './minds';
import { channelWidth, padRadius, paperX } from './route';
import type { Cast, CraftFoe, Point, Table, Workshop } from './types';

const foeOf = (s: Workshop, e: Enemy): CraftFoe | undefined =>
  e.workshopElite && s.site ? `${s.site}Elite` : e.workshopRole;

const dist = (a: Point, b: Point) => length(a.x - b.x, a.z - b.z);
const aim = (c: Cast) => ({ x: c.tx, z: c.tz });
const limit = (v: number) => Math.max(0, Math.min(1, v));
export function segmentGap(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const u = limit(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1));
  return length(p.x - a.x - dx * u, p.z - a.z - dz * u);
}
export const inChannel = (p: Point, i: number, r = 0) => Math.abs(p.x - paperX[i]) + r <= channelWidth + 1e-8 && Math.abs(p.z) + r <= 10;
export function inInkGap(c: Cast, p: Point): boolean {
  return paperX.some((_, i) => (c.gaps & (1 << i)) !== 0 && inChannel(p, i, PLAYER.radius));
}
/** A seal intercepts a direct workshop blow on its way to the player. For the
 * puppets the approach and the turn are two segments, never a shortcut across
 * the bend. Flying shards still need the pottery shield. */
function sheltered(c: Cast, p: Point, field: Point & { radius: number }): boolean {
  if (c.move === 'rail' && segmentGap(p, c, railPivot) > c.width + PLAYER.radius) {
    return segmentGap(field, c, railPivot) <= field.radius || segmentGap(field, railPivot, p) <= field.radius;
  }
  return segmentGap(field, c.move === 'peg' ? aim(c) : c, p) <= field.radius;
}

function sector(p: Point, c: Cast): boolean {
  const dx = p.x - c.x,
    dz = p.z - c.z,
    d = length(dx, dz);
  return d <= c.reach && dx * Math.sin(c.angle) + dz * Math.cos(c.angle) >= d * Math.cos(c.width);
}
function onRail(p: Point, c: Cast, r: number): boolean {
  return Math.min(segmentGap(p, c, railPivot), segmentGap(p, railPivot, aim(c))) <= c.width + r;
}

export function clearHazards(s: Workshop): void {
  s.casts.length = s.shards.length = s.dots.length = 0;
  s.seal = undefined;
  s.borrow = 'empty';
  s.effect = undefined;
  s.blocked = s.branch = s.pads = 0;
  s.water = [-1000, -1000];
  for (const t of s.tables) t.phase = 'wet';
}
function flash(s: Workshop, p: Point, type: NonNullable<Workshop['effect']>['type']): void {
  s.cue++;
  s.effect = { type, x: p.x, z: p.z, until: s.clock + 24 };
}
function feedback(s: Workshop, kind: Workshop['feedback'], ticks = 0): void {
  s.feedback = kind;
  s.ticks = ticks;
  s.feedbackUntil = s.clock + 132;
}
function credit(s: Workshop, stamp = false): void {
  if (s.borrow === 'empty') s.borrow = 'earned';
  if (stamp && !s.options.site && s.site && !s.stamps.includes(s.site)) s.stamps.push(s.site);
  s.successes++;
  feedback(s, 'success');
}
function hit(w: World, e: Enemy, from: Point, share: number): void {
  if (!isAlive(e) || e.kneels) return;
  strikeEnemy(w, e, {
    source: 'turned',
    push: 7,
    poise: 104,
    damage: e.maxHp * share,
    crit: false,
    stagger: 0.65,
    dirX: e.x - from.x,
    dirZ: e.z - from.z,
  });
}
function wash(s: Workshop, i: number): void {
  removeWhere(s.dots, (d) => inChannel(d, i));
  for (const c of s.casts) {
    if (c.move !== 'ink' || c.gaps & (1 << i)) continue;
    const t = (paperX[i] - c.x) / (c.tx - c.x || 1);
    if (t < 0 || t > 1 || Math.abs(c.z + (c.tz - c.z) * t) > 10) continue;
    c.gaps |= 1 << i;
    flash(s, { x: paperX[i], z: c.z + (c.tz - c.z) * t }, 'wash');
  }
}
function pads(w: World, s: Workshop): void {
  const p = w.state.player;
  if (s.site !== 'paper' && s.site !== 'puppet') return;
  let occupied = 0;
  for (let i = 0; i < 2; i++) {
    const bit = 1 << i;
    const pad = { x: paperX[i], z: s.site === 'paper' ? 4 : 3 };
    const inside = dist(p, pad) <= padRadius;
    if (inside) occupied |= bit;
    if (s.pads & bit || (!inside && segmentGap(pad, { x: p.px, z: p.pz }, p) > padRadius)) continue;
    if (s.site === 'paper' && s.clock - s.water[i] >= 126) {
      s.water[i] = s.clock;
      flash(s, pad, 'wash');
    }
    if (s.site === 'puppet' && s.blocked !== i + 1) {
      const c = s.casts.find((a) => a.move === 'rail' && !a.calf);
      if (c?.locked) {
        feedback(s, 'late', s.clock - c.due + lockLead);
        continue;
      }
      s.branch = i === 0 ? -1 : 1;
      if (c) railPath(c, s.branch);
      flash(s, pad, 'turn');
    }
  }
  s.pads = occupied;
}
function glaze(s: Workshop, t: Table): void {
  if (t.phase !== 'wet') return;
  t.phase = 'shield';
  flash(s, t, 'ring');
}
export function shatter(w: World, s: Workshop): void {
  const p = w.state.player;
  for (const t of s.tables) {
    if (t.phase === 'spent' && s.clock >= t.reset) {
      t.phase = 'wet';
      t.group = 0;
    }
    if (t.phase === 'cracked' && !s.shards.some((b) => b.group === t.group)) {
      t.phase = 'spent';
      t.reset = s.clock + 155;
    }
  }
  for (const b of s.shards) {
    const to = { x: b.x + b.vx, z: b.z + b.vz };
    const block = s.tables.find((t) => (t.phase === 'shield' || (t.phase === 'cracked' && t.group === b.group)) && segmentGap(t, b, to) <= 1.8);
    if (block) {
      if (block.phase === 'shield') {
        const reflected = s.tables.some((other) => other.phase === 'cracked' && other.group === b.group);
        block.phase = 'cracked';
        block.group = b.group;
        flash(s, block, 'break');
        const enemy = findEnemy(w, b.owner);
        if (!reflected && enemy && isAlive(enemy) && !enemy.kneels) {
          hit(w, enemy, block, enemy.mind ? 0.07 : 0.35);
          credit(s, !!enemy.mind);
        }
      }
      b.life = 0;
    } else if (segmentGap(p, b, to) < 0.57) {
      if (strikePlayer(w, b.kind, b.damage, b.vx, b.vz, false, 'salvo', b.foe)) feedback(s, 'miss');
      b.life = 0;
    } else {
      b.x = to.x;
      b.z = to.z;
      b.life--;
    }
  }
  removeWhere(s.shards, (b) => b.life <= 0 || length(b.x, b.z) > 16);
}
function borrow(w: World, s: Workshop): void {
  if (w.state.wave.phase !== 'fighting' || (s.borrow !== 'earned' && s.borrow !== 'ready')) return;
  const c = s.casts.find((a) => {
    if (a.move === 'salvo' && !s.tables.some((t) => t.phase === 'wet')) return false;
    if (s.seal) return a.id === s.seal.target;
    // An answer is generated by resolving a beat, after the pad checks on that tick.
    if (a.move === 'answer') return a.born + 1 === s.clock;
    return a.born === s.clock && (a.move === 'ink' || (a.move === 'rail' && !a.calf) || a.move === 'salvo');
  });
  if (s.borrow === 'earned' && c) {
    s.seal = { x: w.state.player.x < 0 ? -2 : 2, z: 0, until: s.clock + 240, target: c.id };
    s.borrow = 'ready';
  }
  const mark = s.seal;
  if (!mark) return;
  const p = w.state.player;
  if (!c || c.id !== mark.target || s.clock >= mark.until) {
    s.seal = undefined;
    s.borrow = 'spent';
  } else if ((p.action === 'dash' || p.action === 'issen') && segmentGap(mark, { x: p.px, z: p.pz }, p) < 1.1) {
    s.seal = undefined;
    s.borrow = 'spent';
    flash(s, mark, 'stamp');
    if (c.move === 'salvo') {
      const table = s.tables.filter((t) => t.phase === 'wet').sort((a, b) => dist(a, c) - dist(b, c))[0];
      if (table) glaze(s, table);
    } else if (c.move === 'answer') c.friendly = true;
    else {
      const enemy = findEnemy(w, c.owner);
      if (c.move === 'rail' && enemy) interrupt(w, enemy, 'stagger', 1.1);
      removeWhere(s.casts, (a) => a.id === c.id);
    }
  }
}
function resolve(w: World, s: Workshop, c: Cast, e: Enemy): void {
  const p = w.state.player;
  let hurt = false;
  const end = aim(c);
  switch (c.move) {
    case 'ink': {
      const onLine = segmentGap(p, c, end) <= c.width + PLAYER.radius;
      const safe = inInkGap(c, p);
      hurt = onLine && !safe;
      if (c.gaps && !c.imprint) {
        credit(s, onLine && safe);
        if (e.mind) hit(w, e, p, 0.06);
      }
      if (hurt) {
        const at = s.water[p.x < 0 ? 0 : 1];
        if (at + 18 > s.clock) feedback(s, 'late', at + 18 - s.clock);
      }
      if (c.repeat) s.casts.push({ ...c, id: ++s.serial, imprint: true, born: s.clock, due: s.clock + 55, repeat: false });
      break;
    }
    case 'skitter': {
      const dest = freeSpot(c.tx, c.tz, e.radius);
      hurt = segmentGap(p, c, dest) <= c.width + PLAYER.radius;
      e.x = dest.x;
      e.z = dest.z;
      const z = Math.max(-8, Math.min(8, p.z));
      s.dots.push({ x: -8, z: z - 1, end: s.clock + 340 }, { x: 8, z: z + 1, end: s.clock + 340 });
      if (firstLesson(w.state.wave.number)) {
        // A harmless first wash demonstrates the two channels before a brush can appear.
        s.dots.at(-2)!.x = -4;
        s.dots.at(-1)!.x = 4;
        if (s.successes === 0 && s.water[0] < 0 && s.water[1] < 0) {
          s.water[0] = s.clock + 15;
          s.water[1] = s.clock + 15;
        }
        hurt = false;
      }
      break;
    }
    case 'flame':
      for (const table of s.tables)
        if (table.phase === 'wet' && sector(table, c)) {
          glaze(s, table);
          if (firstLesson(w.state.wave.number)) credit(s);
        }
      hurt = sector(p, c);
      break;
    case 'salvo':
      for (const offset of [-0.66, -0.44, -0.22, 0.22, 0.44, 0.66]) {
        const angle = c.angle + offset;
        s.shards.push({
          group: c.id,
          owner: e.id,
          kind: e.kind,
          foe: foeOf(s, e),
          x: c.x,
          z: c.z,
          vx: Math.sin(angle) * 0.21,
          vz: Math.cos(angle) * 0.21,
          damage: c.damage,
          life: 154,
        });
      }
      break;
    case 'peg':
      if (!s.branch && !s.casts.some((a) => a.move === 'rail' && a.locked)) s.blocked = c.tx < 0 ? 1 : 2;
      hurt = dist(p, end) <= c.reach;
      break;
    case 'rail': {
      hurt = onRail(p, c, PLAYER.radius);
      let diverted = false;
      for (const other of w.state.enemies) {
        if (other === e && (!other.mind || c.turn)) continue;
        if (!isAlive(other) || other.kneels || !onRail(other, c, other.radius)) continue;
        hit(w, other, c, other.mind ? 0.1 : 0.62);
        if (c.branch && other === e) {
          credit(s, true);
          diverted = true;
        }
      }
      if (!c.calf) {
        if (!e.mind || c.turn) {
          const at = freeSpot(c.tx, c.tz, e.radius);
          e.x = at.x;
          e.z = at.z;
          if (!hurt && !e.kneels && isAlive(e)) interrupt(w, e, 'stagger', 0.84);
        }
        if (c.branch && !diverted) credit(s);
        s.blocked = s.branch = 0;
      }
      flash(s, end, 'turn');
      break;
    }
    case 'beat':
      hurt = sector(p, c);
      s.casts.push({ ...c, id: ++s.serial, move: 'answer', angle: c.angle + Math.PI, born: s.clock, due: s.clock + 124, locked: false });
      flash(s, beatSpot(c.angle), 'ring');
      break;
    case 'answer': {
      const spot = beatSpot(c.angle);
      if (c.friendly || dist(p, spot) <= padRadius) {
        for (const enemy of w.state.enemies) if (enemy === e || sector(enemy, c)) hit(w, enemy, spot, enemy.mind ? 0.09 : 0.6);
        if (!c.friendly) credit(s, ++s.streak >= 2);
        flash(s, spot, 'stamp');
      } else {
        hurt = sector(p, c);
        if (!hurt && c.lastOnMark !== undefined) feedback(s, 'early', s.clock - c.lastOnMark);
        s.streak = 0;
      }
      break;
    }
    case 'sweep':
      hurt = sector(p, c);
      break;
    case 'slam':
      hurt = dist(p, c) <= c.reach;
      break;
  }
  if (!hurt) return;
  const field = w.state.seal?.circle;
  const guarded = field && !s.options.legacySeal && sheltered(c, p, field);
  if (strikePlayer(w, c.kind, guarded ? c.damage * 0.25 : c.damage, p.x - c.x, p.z - c.z, false, c.move, foeOf(s, e))) {
    if (s.feedback !== 'late') feedback(s, guarded ? 'sheltered' : 'miss');
    flash(s, p, 'hit');
  }
}
export function playWorkshop(w: World, foesMove: boolean): void {
  const s = w.state.workshop;
  if (!s?.site || !['boss', 'fighting'].includes(w.state.wave.phase)) return;
  if (w.state.phase !== 'playing' || w.state.enemies.some((e) => e.mind && (e.kneels > 0 || !isAlive(e)))) {
    clearHazards(s);
    return;
  }
  if (foesMove) s.clock++;
  if (s.clock >= s.feedbackUntil) s.feedback = undefined;
  if (s.effect && s.effect.until < s.clock) s.effect = undefined;
  pads(w, s);
  borrow(w, s);
  if (!foesMove) return;
  removeWhere(s.dots, (d) => d.end < s.clock);
  for (let i = 0; i < 2; i++)
    if (s.water[i] + 18 === s.clock) {
      const before = s.dots.length;
      wash(s, i);
      if (s.dots.length < before) {
        flash(s, { x: paperX[i], z: 3 }, 'wash');
        credit(s);
      }
    }
  // Player pad entry wins ties with the puppet peg, including on the lock tick.
  const count = s.casts.length;
  for (let i = 0; i < count; i++) {
    const c = s.casts[i];
    const e = findEnemy(w, c.owner);
    if (
      !e ||
      !isAlive(e) ||
      e.kneels ||
      ((e.anim === 'hurt' || e.anim === 'stagger') && !c.imprint && c.move !== 'answer' && s.clock - c.born < 20)
    ) {
      c.due = -1;
      if (e) e.workshopCast = 0;
      continue;
    }
    if (c.move === 'rail' && !c.locked && c.due - s.clock <= lockLead) c.locked = true;
    if (c.move === 'answer' && !c.locked && c.due - s.clock <= 94) {
      c.angle += c.turn ?? 0;
      c.locked = true;
    }
    if (c.move === 'answer' && c.locked && dist(w.state.player, beatSpot(c.angle)) <= padRadius) c.lastOnMark = s.clock;
    if (s.clock < c.due) continue;
    // Lightning takes priority over a competing floor-wide strike.
    if (w.state.telegraphs.some((g) => g.ownerId === w.state.omen?.ownerId)) {
      c.due += 36;
      continue;
    }
    resolve(w, s, c, e);
    c.due = -1;
    if (w.state.phase !== 'playing') break;
  }
  removeWhere(s.casts, (c) => c.due < 0);
  if (w.state.phase === 'playing' && s.site === 'kiln') shatter(w, s);
  // A stroke or a shard can land the final blow inside this update. There is no workshop tick during mourning.
  if (w.state.phase !== 'playing') {
    clearHazards(s);
    return;
  }
  if (s.options.demo && ((s.successes > 0 && s.clock + 65 >= s.feedbackUntil) || s.clock >= 1200)) s.complete = true;
}

/** Walk the same route with the same inputs as the player. A sample is never a saved run. */
export function lessonInput(state: SimState, input: PlayerInput): PlayerInput {
  const s = state.workshop!;
  const p = state.player;
  let target: Point = { x: 0, z: 0 };
  if (s.site === 'paper' && s.casts.some((c) => c.move === 'ink')) target = { x: -4, z: 4 };
  if (s.site === 'puppet') {
    const boss = state.enemies.find((e) => !!e.workshopRole);
    target = { x: s.blocked === 1 ? 4 : s.blocked === 2 ? -4 : boss && boss.x < 0 ? -4 : 4, z: 3 };
  }
  if (s.site === 'drum') {
    const answer = s.casts.find((c) => c.move === 'answer');
    if (answer) target = beatSpot(answer.angle);
  }
  const d = dist(p, target);
  return {
    ...input,
    moveX: d > 0.25 ? (target.x - p.x) / d : 0,
    moveZ: d > 0.25 ? (target.z - p.z) / d : 0,
    dash: false,
    slash: false,
    volley: false,
    chain: false,
    wheel: false,
    myriad: false,
    thrust: false,
    toggleAuto: p.autoSlash,
  };
}
