/** A scene without a screen, for tests that ask what is drawn. Who uses it has to stand in for the great sword, whose steel needs one. */
import { BoxGeometry, BufferAttribute, Color, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Texture, Vector3, type ShaderMaterial } from 'three';
import { expect } from 'vitest';
import type { PondContext } from '../../src/render/world/water';

export const picture = Object.assign(new Texture(), { image: { width: 2, height: 1 } });
/** Every place on the picture of the brush is the whole of it. */
const places = new Proxy({}, { get: () => [0, 0, 1, 1] });
export function stage(level = 'high') {
  const scene = new Scene(),
    shape = new BoxGeometry(),
    model = () => [{ geometry: shape, material: new MeshStandardMaterial({ map: picture }) }],
    color = new Color(),
    palette = { key: color, hemiSky: color, keyIntensity: 1, hemiIntensity: 1, keyDirection: new Vector3(0, 1, 0) },
    ctx = {
      scene,
      camera: new PerspectiveCamera(),
      renderer: { getDrawingBufferSize: () => {} },
      quality: { level, particles: 1 },
      env: { palette, uniforms: { uNoise: { value: picture } }, flash() {} },
      assets: { parts: model, node: () => Object.assign(new Mesh(), { userData: places }) },
    } as unknown as PondContext;
  shape.setAttribute('_piece', new BufferAttribute(new Float32Array(shape.attributes.position.count), 1));
  return { ctx, scene };
}
export const shown = (scene: Scene) => scene.children.filter((o) => o.name.startsWith('vfx.') && o.visible).map((o) => o.name);
/** How many of one piece the last frame has. */
export const count = (scene: Scene, name: string, nth = 0) => {
  const mesh = scene.children.filter((o) => o.name === 'vfx.' + name)[nth] as Mesh;
  return mesh.visible ? (mesh.geometry as unknown as { instanceCount: number }).instanceCount : 0;
};
/** How many of the strokes in the air give light. The others are ink. */
export const alight = (scene: Scene) => {
  const { geometry } = scene.children.find((o) => o.name === 'vfx.glints') as Mesh,
    { aPhase } = geometry.attributes;
  let n = 0;
  for (let i = 0; i < count(scene, 'glints'); i++) n += +(aPhase.getY(i) > 0.01);
  return n;
};
/** Red, orange and amber belong to danger. */
export const warm = (c: Color) => {
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
  return s > 0.25 && l > 0.02 && (h < 0.2 || h > 0.86);
};

/** The colour of every single thing in the last frame, a rung of a stroke like a mark on the ground, a grain of dust or ash. */
export function* tints(scene: Scene) {
  for (const { geometry, material, name, visible } of scene.children as Mesh[]) {
    if (!visible || !geometry || !name.startsWith('vfx.')) continue;
    // All of one kind have one colour.
    const { uTint, uRims } = (material as ShaderMaterial).uniforms;
    if (uTint || uRims) {
      for (const tint of uTint ? [uTint.value] : uRims.value) yield { name, tint: (tint as Color).clone() };
      continue;
    }
    const tint = geometry.getAttribute('aTint') ?? geometry.getAttribute('aLook');
    // Nothing is drawn that this test does not see.
    expect(tint, name).toBeDefined();
    const { instanceCount } = geometry as unknown as { instanceCount?: number },
      { count: drawn } = geometry.drawRange,
      many = instanceCount ?? geometry.index!.getX(drawn - 1) + 1;
    for (let i = 0; i < many; i++) yield { name, tint: new Color(tint.getX(i), tint.getY(i), tint.getZ(i)) };
  }
}
