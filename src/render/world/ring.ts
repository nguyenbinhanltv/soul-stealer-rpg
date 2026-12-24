/** The duelling ground: a ring of old swords that stand in the pond, point down, as long as a duel lasts. */
import { InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type MeshStandardMaterial } from 'three';
import { TAU } from '../../game/math';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { stylize } from '../stylized';

/** One sword after the other: of which family, by turns. The heavy ones stand like posts between the others. */
const ORDER = ['blade_crush_1', 'blade_pierce_1', 'blade_slash_1', 'blade_pierce_1', 'blade_slash_1', 'blade_pierce_1'] as const;
const TURNS = 6;
const COUNT = ORDER.length * TURNS;
/** Metres from the middle, and how much of that differs from sword to sword. */
const RADIUS = 9.7;
const UNEVEN = 0.5;
const SIZE = { least: 1.9, most: 2.7 };
/** How far the grip is above the water, before its size, and how far it leans. */
const STANDS = { height: 1.02, lean: 0.17 };
/** They come up from this far below, one after another all the way round, and go down again together. */
const BELOW = 5;
const RISES = { each: 0.55, round: 0.9 };
const SINKS = 1.6;

/** Always the same scatter, from 0 to 1. */
const scatter = (i: number, salt: number) => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function createRing(ctx: RenderContext): SceneSystem {
  const { assets, env, scene } = ctx;
  const materials: MeshStandardMaterial[] = [];
  const kinds = [...new Set(ORDER)];
  const meshes = kinds.flatMap((name) => {
    const count = ORDER.filter((other) => other === name).length * TURNS;
    return assets.parts('blades', name).map((part) => {
      const material = stylize((part.material as MeshStandardMaterial).clone(), env, { rim: 0.6, lamp: 1, wet: true });
      materials.push(material);
      const mesh = new InstancedMesh(part.geometry, material, count);
      mesh.name = `ring ${name}`;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.layers.enable(LAYER_REFLECT);
      scene.add(mesh);
      return { mesh, name };
    });
  });

  const down = new Vector3();
  const from = new Vector3(0, 1, 0);
  const swords = Array.from({ length: COUNT }, (_, i) => {
    const angle = (i / COUNT) * TAU;
    const radius = RADIUS + (scatter(i, 1) - 0.5) * 2 * UNEVEN;
    const size = MathUtils.lerp(SIZE.least, SIZE.most, scatter(i, 2));
    down.set((scatter(i, 3) - 0.5) * 2 * STANDS.lean, -1, (scatter(i, 4) - 0.5) * 2 * STANDS.lean).normalize();
    const turn = new Quaternion().setFromAxisAngle(down, scatter(i, 5) * TAU).multiply(new Quaternion().setFromUnitVectors(from, down));
    const name = ORDER[i % ORDER.length];
    return { name, turn, size: new Vector3().setScalar(size), x: Math.sin(angle) * radius, z: Math.cos(angle) * radius, y: STANDS.height * size, after: (i / COUNT) * RISES.round };
  });
  const place = new Matrix4();
  const at = new Vector3();
  /** Seconds since they began to rise, and how far they have sunk again, 0 to 1. */
  let since = 0;
  let sunk = 1;
  let rehearsed = false;

  const lay = () => {
    const next = new Map<string, number>();
    for (const { name, turn, size, x, y, z, after } of swords) {
      const up = MathUtils.smoothstep(since - after, 0, RISES.each) * (1 - sunk * sunk);
      const slot = next.get(name) ?? 0;
      next.set(name, slot + 1);
      place.compose(at.set(x, y - BELOW * (1 - up), z), turn, size);
      for (const { mesh, name: other } of meshes) if (other === name) mesh.setMatrixAt(slot, place);
    }
    for (const { mesh } of meshes) mesh.instanceMatrix.needsUpdate = true;
  };
  lay();

  return {
    name: 'ring',
    onEvent(event, sim) {
      if (event.type === 'runStart' && sim.duel) {
        // Whoever fights again at once finds them standing.
        if (sunk > 0) since = sunk = 0;
      }
    },
    update({ dt, simDt }, { duel }) {
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      if (duel) {
        const before = since;
        since += simDt;
        if (before < RISES.round + RISES.each) lay();
      } else if (sunk < 1) {
        sunk = Math.min(1, sunk + dt / SINKS);
        lay();
      }
      const shown = duel !== null || sunk < 1;
      for (const { mesh } of meshes) mesh.visible = shown;
    },
    dispose() {
      for (const { mesh } of meshes) {
        scene.remove(mesh);
        mesh.dispose();
      }
      for (const material of materials) material.dispose();
    },
  };
}
