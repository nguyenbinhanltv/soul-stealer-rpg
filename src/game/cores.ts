/** What volatile elites leave behind: a core that swells and bursts, and spares neither side. */
import { strikeEnemy } from './combat';
import { foeDamage, foeHealth, TICK, VOLATILE } from './config';
import { Math } from './exact';
import { inCircle, paint, wipe } from './hazards';
import { EPSILON, length } from './math';
import { strikePlayer } from './vitals';
import { emit, nextId, type Core, type Enemy, type World } from './world';

export function leaveCore(w: World, enemy: Enemy): void {
  const { number } = w.state.wave;
  const { radius, fuse: duration, harm, damage } = VOLATILE;
  const { x, z } = enemy;
  const core: Core = {
    id: nextId(w),
    x,
    y: enemy.y + enemy.height * 0.5,
    z,
    radius,
    time: 0,
    duration,
    harm: harm * foeDamage(number),
    damage: damage * foeHealth(number),
  };
  w.state.cores.push(core);
  paint(w, core, 'circle', x, z, 0, radius, duration);
  emit(w, { type: 'core', x, y: core.y, z, radius, duration });
}

function burst(w: World, { id, x, y, z, radius, harm, damage }: Core): void {
  const { player, enemies, phase } = w.state;
  wipe(w, id);
  emit(w, { type: 'coreBurst', x, y, z, radius });
  emit(w, { type: 'groundImpact', x, z, radius, hostile: true });
  if (phase !== 'playing') return;
  if (inCircle(w, x, z, radius)) strikePlayer(w, 'core', harm, player.x - x, player.z - z);
  const { push, stagger } = VOLATILE;
  for (const enemy of enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    if (length(dirX, dirZ) > radius + enemy.radius) continue;
    strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise: 0, crit: false, source: 'core' });
  }
}

export function updateCores(w: World): void {
  const { cores } = w.state;
  let kept = 0;
  for (const core of cores) {
    core.time = Math.min(core.duration, core.time + TICK);
    if (core.time >= core.duration - EPSILON) burst(w, core);
    else cores[kept++] = core;
  }
  cores.length = kept;
}
