import type { Object3D } from 'three';
import { distance, type Point } from '../../world/shore';
import { LANTERN_LIGHTS, type Environment } from '../environment';

interface Lamp {
  point: Point;
  light: Object3D;
  glow: Object3D;
  watch?: string;
}

/** The lamps along the way. The nearest ones light what stands around them. */
export class Lamps {
  private readonly lamps: Lamp[] = [];
  add(lamp: Lamp) {
    this.lamps.push(lamp);
  }
  update(p: Point, quests: readonly string[], env: Environment, time: number) {
    const { uLightPosition, uLightColor } = env.uniforms;
    const { lantern, lanternIntensity } = env.palette;
    let slot = 0;
    for (const { point, light, glow, watch } of this.lamps) {
      if (watch) light.visible = glow.visible = quests.includes(watch) || quests.includes('gate');
      if (!light.visible || distance(point, p) > 18) continue;
      if (slot === LANTERN_LIGHTS) continue;
      const power = lanternIntensity * (0.96 + 0.04 * Math.sin(4 * time + point.z));
      uLightPosition.value[slot].set(point.x, 1.24, point.z, 4.5);
      uLightColor.value[slot].copy(lantern).multiplyScalar(power * 1.25);
      slot++;
    }
    while (slot < LANTERN_LIGHTS) uLightColor.value[slot++].setScalar(0);
  }
}
