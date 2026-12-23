/** Image-based light for metal and lacquer: a small environment map baked from the season's own sky. */
import { Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, type WebGLRenderTarget } from 'three';
import type { RenderContext, SceneSystem } from '../contracts';

/** Points of a season change at which the map is baked again, so it never jumps far at once. */
const STEPS = [0.35, 0.7, 1];
const INTENSITY = 0.42;

export function createReflections(ctx: RenderContext, sky: Mesh): SceneSystem {
  const { env, scene, renderer } = ctx;
  const generator = new PMREMGenerator(renderer);
  const studio = new Scene();
  const dome = new Mesh(sky.geometry, sky.material);
  dome.frustumCulled = false;
  studio.add(dome);
  // A ring of lantern light near the horizon gives blades warm streaks.
  const lampGeometry = new SphereGeometry(1.6, 12, 8);
  const lampMaterial = new MeshBasicMaterial();
  for (let i = 0; i < 5; i++) {
    const lamp = new Mesh(lampGeometry, lampMaterial);
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    lamp.position.set(Math.sin(angle) * 16, 1.5 + (i % 2) * 3, Math.cos(angle) * 16);
    studio.add(lamp);
  }
  const lampColor = new Color();
  let baked: WebGLRenderTarget | null = null;
  let bakedAt = -1;
  let bakedBiome = env.biome;
  let bakedOmen = env.omen;

  const bake = () => {
    lampMaterial.color.copy(lampColor.copy(env.palette.lantern).multiplyScalar(7));
    const next = generator.fromScene(studio, 0.015, 0.1, 200);
    baked?.dispose();
    baked = next;
    scene.environment = next.texture;
  };

  return {
    name: 'reflections',
    update() {
      scene.environmentIntensity = ctx.quality.level === 'low' ? INTENSITY * 0.8 : INTENSITY;
      if (env.biome !== bakedBiome || env.omen !== bakedOmen) {
        bakedBiome = env.biome;
        bakedOmen = env.omen;
        bakedAt = -1;
        if (env.blend < 1) return;
      }
      const step = STEPS.findLastIndex((at) => env.blend >= at);
      if (step > bakedAt || !baked) {
        bakedAt = Math.max(step, 0);
        bake();
      }
    },
    onContextRestored() {
      // Nothing to release: the map went with the old context.
      baked = null;
    },
    dispose() {
      scene.environment = null;
      baked?.dispose();
      generator.dispose();
      lampGeometry.dispose();
      lampMaterial.dispose();
    },
  };
}
