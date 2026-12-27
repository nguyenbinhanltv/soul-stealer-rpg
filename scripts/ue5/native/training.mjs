// Shared web harness for both the standalone native checks and local browser captures.
// Limit this fixture to the paired-Husk pond. No school, score, or wave director.
import { createBlade, rememberPose } from '../../../src/game/blade';
import { resetFan, snapToFan } from '../../../src/game/fan';
import { updateToll } from '../../../src/game/toll';
import { updateBlades } from '../../../src/game/volley';
import { TICK } from '../../../src/game/config';
import { spawnEnemy } from '../../../src/game/enemies/common';
import { updateEnemies } from '../../../src/game/enemies';
import { advanceWarnings } from '../../../src/game/hazards';
import { updateLock } from '../../../src/game/lock';
import { updateOrbs } from '../../../src/game/orbs';
import { updatePlayer } from '../../../src/game/player';
import { drainFervor, refreshMultipliers } from '../../../src/game/progression';
import { Rng } from '../../../src/game/rng';
import { flow } from '../../../src/game/still';
import { createPlayer, createWorld } from '../../../src/game/world';
import { IDLE } from '../../../tests/bot';

export function training(seed, spawn, auto, armed, previousId = 0) {
  const w = createWorld(), s = w.state, p = s.player = createPlayer(0.4);
  // Same ID boundary as reset() in sim.ts. A live browser still has title
  // meshes. Reusing their IDs would turn tier 3 and 2 blades into tier 1.
  w.lastId = w.before = previousId;
  s.phase = 'playing';
  p.autoSlash = auto;
  refreshMultipliers(w);
  w.rng = new Rng(seed);
  if (armed) {
    s.blades.push(createBlade(w, 'slash', 1, 0), createBlade(w, 'pierce', 1, 1));
    resetFan(w);
    for (const b of s.blades) snapToFan(w, b);
  }
  spawnEnemy(w, 'husk', spawn[0], spawn[1]);
  spawnEnemy(w, 'husk', spawn[2], spawn[3]);
  w.events.length = 0;
  function step(x, z, buttons) {
    const advance = flow(w);
    s.tick++;
    s.time += TICK;
    p.px = p.x;
    p.pz = p.z;
    p.actionTime += TICK;
    for (const orb of s.orbs) Object.assign(orb, { px: orb.x, py: orb.y, pz: orb.z });
    for (const c of s.crescents) Object.assign(c, { px: c.x, pz: c.z });
    s.wheel.px = s.wheel.x;
    s.wheel.pz = s.wheel.z;
    s.wheel.pangle = s.wheel.angle;
    s.formation.pturn = s.formation.turn;
    s.ride.plean = s.ride.lean;
    // sim.ts advances flash on every tick, including ordinary still water.
    for (const foe of s.enemies) foe.flash = Math.max(0, foe.flash - TICK / 0.18);
    for (const b of s.blades) {
      rememberPose(b);
      b.phaseTime += TICK;
    }
    if (advance) {
      for (const e of s.enemies) {
        Object.assign(e, { px: e.x, py: e.y, pz: e.z });
        e.animTime += TICK;
      }
      for (const ring of s.shockwaves) ring.pradius = ring.radius;
      advanceWarnings(w);
    }
    updatePlayer(w, { ...IDLE, moveX: x / 99, moveZ: z / 99, slash: !!(buttons & 1),
      dash: !!(buttons & 2), dashHeld: !!(buttons & 4), volley: !!(buttons & 8), volleyHeld: !!(buttons & 16),
      formation: !!(buttons & 128), toggleAuto: !!(buttons & 512), preciseDash: !!(buttons & 1024) });
    if (advance) updateEnemies(w);
    const dead = s.phase === 'dead';
    if (!dead) {
      updateLock(w, !!(buttons & 256));
      if (armed) updateBlades(w);
      updateToll(w, 0);
      updateOrbs(w);
      drainFervor(w);
      refreshMultipliers(w);
    }
    const won = !dead && !s.enemies.length && !s.orbs.length && s.stats.kills === 2;
    if (won) w.events.push({ type: 'won' });
    return { dead, won };
  }
  return { w, step };
}
