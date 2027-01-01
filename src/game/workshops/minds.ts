/** Enemy decisions. The ground remembers a cast after its aim locks, never after its owner dies. */
import { TICK, stepOf } from '../config';
import { enterSecondPhase } from '../enemies/boss';
import { animDone, distanceToPlayer, facePlayer, halt, setAnim, showGait, walk, windUp } from '../enemies/common';
import { mayShoot, mayWindUp } from '../enemies/director';
import { Math } from '../exact';
import { countDown, length } from '../math';
import type { Enemy, World } from '../world';
import { kilnMouths } from './route';
import type { Cast, Move, Point, Role, Workshop } from './types';

const score: Record<Role, readonly Move[]> = {
  marten: ['skitter'],
  brush: ['ink'],
  fan: ['flame'],
  beetle: ['salvo'],
  buffalo: ['rail'],
  jester: ['peg'],
  stork: ['beat'],
  strongman: ['beat'],
  painter: ['ink', 'sweep', 'ink', 'slam'],
  potter: ['flame', 'salvo', 'slam', 'sweep'],
  master: ['rail', 'sweep', 'rail', 'slam'],
  keeper: ['beat', 'slam', 'beat', 'sweep'],
};
export const beatRadius = 5.5;
export const lockLead = 42;
export const railPivot = { x: 0, z: 0 };
export const beatSpot = (angle: number) => ({ x: Math.sin(angle) * beatRadius, z: Math.cos(angle) * beatRadius });

function start(s: Workshop, e: Enemy, move: Move, delay: number, p: Point): Cast {
  const born = s.clock + 1;
  const cast: Cast = {
    id: ++s.serial,
    owner: e.id,
    kind: e.kind,
    move,
    x: e.x,
    z: e.z,
    tx: p.x,
    tz: p.z,
    angle: Math.atan2(p.x - e.x, p.z - e.z),
    width: 0.7,
    reach: 5,
    born,
    due: born + delay,
    damage: e.damage * (e.mind ? 1.8 : move === 'salvo' || move === 'beat' ? 0.54 : move === 'flame' ? 0.72 : 1),
    gaps: 0,
  };
  s.casts.push(cast);
  return cast;
}

function follow(s: Workshop, c: Cast, after: number): Cast {
  const next = { ...c, id: ++s.serial, due: c.due + after, repeat: false };
  s.casts.push(next);
  return next;
}

export function railPath(c: Cast, branch: number): void {
  c.branch = branch;
  if (!branch) {
    c.tx = 0;
    c.tz = 11;
  } else {
    c.tx = branch * 10;
    c.tz = -5;
  }
}

function plan(w: World, e: Enemy, s: Workshop, role: Role, move: Move, turn: number): void {
  const p = w.state.player;
  const late = e.mind?.phase === 2,
    elite = e.workshopElite;
  const heavy = !!e.mind;
  const c = start(s, e, move, 72, p);
  const practice = s.options.demo;
  const sign = p.x < 0 ? -1 : 1;
  switch (move) {
    case 'skitter': {
      c.tx = Math.max(-9, Math.min(9, p.x - sign * 3));
      c.tz = Math.max(-8, Math.min(8, p.z + 1));
      c.width = 0.55;
      c.due = c.born + 52;
      break;
    }
    case 'ink': {
      // Lay two anchors at a readable height even when the marten fell before leaving ink.
      const a = s.dots.at(-2),
        b = s.dots.at(-1);
      const z = practice ? 3 : Math.max(-8, Math.min(8, p.z));
      c.x = -11;
      c.tx = 11;
      c.z = z;
      c.tz = z;
      if (a && b && !heavy && !elite && !practice) {
        c.x = a.x;
        c.z = a.z;
        c.tx = b.x;
        c.tz = b.z;
        s.dots.splice(-2);
      } else if (!heavy && !elite && turn > 0 && !practice) {
        c.x = Math.max(-12, p.x - 5);
        c.tx = Math.min(12, p.x + 5);
        c.due += 24;
      }
      c.width = 0.78;
      if (elite) {
        const cross = follow(s, c, 44);
        cross.z = z - 5;
        cross.tz = z + 5;
      }
      c.repeat = late;
      break;
    }
    case 'flame': {
      c.reach = heavy ? 19 : 12;
      c.width = heavy ? 0.78 : 0.52;
      if (heavy) {
        const at = kilnMouths[0];
        c.x = at.x;
        c.z = at.z;
        c.angle = Math.atan2(p.x - c.x, p.z - c.z);
      }
      if (practice) c.angle = Math.atan2(-c.x, -5 - c.z);
      break;
    }
    case 'salvo': {
      if (heavy) {
        const at = kilnMouths[late ? 1 + (Math.floor(turn / 4) % 2) : 0];
        c.x = at.x;
        c.z = at.z;
        c.angle = Math.atan2(p.x - c.x, p.z - c.z);
      }
      c.reach = 26;
      c.width = 0.7;
      if (elite) follow(s, c, 54).angle += 0.38;
      break;
    }
    case 'rail': {
      c.x = heavy && !late ? (e.x < 0 ? 8 : -8) : e.x;
      c.z = heavy && !late ? -8 : e.z;
      c.width = 1.12;
      c.due = c.born + 144;
      c.turn = late ? 1 : 0;
      railPath(c, s.branch);
      if (elite) {
        const calf = follow(s, c, 68);
        calf.calf = true;
        calf.locked = true;
        calf.width = 0.62;
        railPath(calf, 0);
      }
      break;
    }
    case 'peg':
      c.tx = sign * 4;
      c.tz = 3;
      c.reach = 1.55;
      c.due = c.born + 60;
      break;
    case 'beat': {
      const unit = Math.PI / 4;
      c.x = 0;
      c.z = 0;
      c.width = role === 'strongman' || (heavy && turn % 4 === 2) ? 0.76 : 0.38;
      c.angle = Math.round(Math.atan2(p.x, p.z) / unit) * unit;
      c.reach = 14.8;
      c.turn = late ? unit : 0;
      c.fake = !!elite;
      if (elite) c.due += 30;
      break;
    }
    case 'sweep':
      c.width = 1.43;
      c.reach = 5.7;
      c.due = c.born + 58;
      break;
    case 'slam':
      c.x = p.x;
      c.z = p.z;
      c.reach = 2.9;
      c.due = c.born + 66;
      break;
  }
  s.role = role;
  s.elite = !!elite;
  s.nextCast = c.born + (move === 'peg' ? 25 : 52);
  e.workshopTurn = turn + 1;
  e.workshopCast = c.due - c.born;
  e.facing = Math.atan2(p.x - e.x, p.z - e.z);
  windUp(w, e, move === 'salvo' ? 'bolt' : move === 'sweep' ? 'cleave' : 'slam', e.workshopCast * TICK);
  halt(e);
}

export function actWorkshop(w: World, e: Enemy, s: Workshop, role: Role): void {
  if (e.mind?.phase === 1 && e.hp <= e.maxHp / 2) enterSecondPhase(w, e.mind);
  if (e.anim === 'windup') {
    const main = s.casts.find((c) => c.owner === e.id);
    e.workshopCast = main ? Math.max(0, main.due - s.clock) : 0;
    if (role === 'fan' && e.animTime < 0.28) walk(e, -Math.sin(e.facing), -Math.cos(e.facing), 1.4, 9);
    else halt(e);
    if (!main || animDone(e)) setAnim(e, 'attack', 0.25);
    return;
  }
  if (e.anim === 'attack' || e.anim === 'recover') {
    halt(e);
    if (!animDone(e)) return;
    if (e.anim === 'attack') {
      e.workshopCast = 0;
      e.attack = null;
      setAnim(e, 'recover', e.mind?.phase === 2 ? 0.38 : 0.7);
      return;
    }
    e.cooldown = e.mind ? 0.3 : 1;
    setAnim(e, 'idle');
  }
  const p = w.state.player;
  facePlayer(w, e, 9);
  e.cooldown = countDown(e.cooldown);
  const turn = e.workshopTurn ?? 0;
  const moves = score[role],
    move = moves[turn % moves.length];
  const distance = distanceToPlayer(w, e);
  let target: Point = p;
  if (role === 'jester') target = { x: p.x < 0 ? -4 : 4, z: 3 };
  if (role === 'master' && move === 'rail' && e.mind?.phase === 1) target = { x: e.x < 0 ? -7 : 7, z: -3.5 };
  const dx = target.x - e.x,
    dz = target.z - e.z;
  const close = target !== p ? length(dx, dz) < 1.1 : distance < (move === 'sweep' ? 4.7 : role === 'marten' ? 6 : 9);
  const waitForRail = move !== 'peg' && s.casts.some((c) => c.move === 'rail' || c.move === 'answer' || c.move === 'beat');
  const able = close || e.animTime > 3 || (!!e.mind && target === p);
  if (
    able &&
    !e.cooldown &&
    s.clock >= s.nextCast &&
    !waitForRail &&
    s.casts.length < 2 &&
    mayWindUp(w, e) &&
    (move !== 'salvo' || mayShoot(w, 1.2)) &&
    !w.state.telegraphs.some((g) => g.ownerId === w.state.omen?.ownerId)
  ) {
    plan(w, e, s, role, move, turn);
    return;
  }
  if (!close) walk(e, dx, dz, e.speed, 6);
  else if (role === 'beetle' || role === 'brush' || role === 'stork') walk(e, dz * e.circle, -dx * e.circle, e.speed * 0.42, 4);
  else halt(e);
  showGait(e);
}

// Standing on a pad must never depend on a tap, pointer coordinates or a frame edge.
export const firstLesson = (wave: number) => stepOf(wave) === 1;
