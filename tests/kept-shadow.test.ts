/** The shadow of what stands still is drawn once, and again only when it has to be. */
import { BoxGeometry, DirectionalLight, Mesh, PerspectiveCamera, Scene, ShaderChunk, Vector3, WebGLRenderTarget, type Camera, type Light, type WebGLRenderer } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { QualityLevel } from '../src/render/contracts';
import { lookAlong } from '../src/render/aim';
import { KeptShadow, LAYER_KEPT } from '../src/render/keptShadow';

const SUN = new Vector3(-0.45, 0.81, 0.37).normalize();

function scene(level: QualityLevel | null) {
  const kept = new KeptShadow(),
    world = new Scene(),
    camera = new PerspectiveCamera(),
    fight = new DirectionalLight(),
    tree = new Mesh(new BoxGeometry()),
    drawn: { light: Light; casts: boolean }[] = [],
    render = vi.fn((lights: Light[]) => void lights.forEach((light) => drawn.push({ light, casts: tree.castShadow }))),
    renderer = { shadowMap: { autoUpdate: true, render } } as unknown as WebGLRenderer;
  kept.watch(renderer, world);
  kept.setLevel(level);
  tree.castShadow = true;
  kept.hold(tree);
  const draw = (of = world, by: Camera = camera) => {
    drawn.length = 0;
    (renderer.shadowMap as unknown as { render(lights: Light[], of: Scene, by: Camera): void }).render([fight], of, by);
    return drawn.length > 1;
  };
  /** So many frames, and in which of them it was drawn. */
  const play = (frames: number, x: (i: number) => number = () => 0, sun: (i: number) => Vector3 = () => SUN) =>
    Array.from({ length: frames }, (_, i) => (kept.aim(x(i), 0, sun(i)), draw())).flatMap((again, i) => (again ? [i] : []));
  return { kept, world, camera, tree, drawn, renderer, draw, play };
}

describe('the shadow that is kept', () => {
  it('is drawn once for what does not move', () => {
    const { play, kept, tree } = scene('low');
    expect(play(300)).toEqual([0]);
    expect(kept.uniforms.uKept.value.x).toBe(1);
    expect(kept.uniforms.tKept.value).not.toBeNull();
    // From then on the map of the fight need not draw it.
    expect(tree.castShadow).toBe(false);
    expect(tree.layers.isEnabled(LAYER_KEPT) && tree.layers.isEnabled(0)).toBe(true);
  });

  it('follows whoever walks a few metres at a time, and at once whoever is suddenly elsewhere', () => {
    const { play } = scene('low');
    expect(play(200, (i) => i * 0.1)).toHaveLength(4);
    expect(play(3, () => 400)).toEqual([0]);
  });

  it('is drawn in every fourth frame at most while the sun turns or something changes', () => {
    const { play, kept } = scene('high');
    const turning = play(41, undefined, (i) => new Vector3(-0.45 + i * 0.01, 0.81, 0.37).normalize());
    expect(turning).toHaveLength(11);
    play(8, undefined, () => SUN);
    // So little is not seen.
    expect(play(8, undefined, () => SUN.clone().add(new Vector3(0.001, 0, 0)).normalize())).toEqual([]);
    kept.change();
    expect(play(8)).toHaveLength(1);
  });

  it('leaves the map of the fight everything on high, and only counts beyond it', () => {
    const { play, tree, kept } = scene('high');
    play(2);
    expect(tree.castShadow).toBe(true);
    expect(kept.covers).toBe(false);
    expect(kept.uniforms.uKept.value.y).toBe(1);
  });

  it('is left alone by the mirror, by other scenes and while no shadow is drawn', () => {
    const { kept, draw, camera, renderer } = scene('low');
    kept.aim(0, 0, SUN);
    expect(draw(new Scene())).toBe(false);
    camera.layers.set(1);
    expect(draw()).toBe(false);
    camera.layers.set(0);
    renderer.shadowMap.autoUpdate = false;
    expect(draw()).toBe(false);
    renderer.shadowMap.autoUpdate = true;
    expect(draw()).toBe(true);
  });

  it('has all of the set in it, whatever the map of the fight draws', () => {
    const { play, kept, drawn } = scene('medium');
    play(1);
    expect(drawn.map(({ casts }) => casts)).toEqual([true, false]);
    kept.change();
    play(8);
    kept.change();
    kept.aim(0, 0, SUN);
    kept.due = true;
    play(1);
    expect(drawn.map(({ casts }) => casts)).toEqual([true, false]);
  });

  it('shows nothing old after a change of level or a lost card, and lets go of what it had', () => {
    const { kept, play, tree, renderer, world } = scene('low');
    play(1);
    const { tKept, uKept } = kept.uniforms;
    const gone = vi.spyOn(WebGLRenderTarget.prototype, 'dispose');
    kept.setLevel('medium');
    expect(gone).toHaveBeenCalledTimes(1);
    gone.mockRestore();
    expect([tKept.value, uKept.value.x, tree.castShadow]).toEqual([null, 0, true]);
    play(1);
    expect(tree.castShadow).toBe(false);
    kept.watch(renderer, world);
    expect([tKept.value, uKept.value.x, tree.castShadow]).toEqual([null, 0, true]);
    kept.setLevel(null);
    expect(play(20)).toEqual([]);
    expect(kept.on).toBe(false);
  });

  it('gives back what begins to move', () => {
    const { kept, play, tree } = scene('low');
    play(1);
    kept.release(tree);
    expect(tree.castShadow).toBe(true);
    expect(tree.layers.isEnabled(LAYER_KEPT)).toBe(false);
    expect(play(8)).toHaveLength(1);
    expect(tree.castShadow).toBe(true);
  });
});

it('places a light in whole texels, so that edges on the ground stand still', () => {
  const light = new DirectionalLight();
  Object.assign(light.shadow.camera, { left: -15, right: 15 });
  light.shadow.mapSize.set(1000, 1000);
  const right = new Vector3(0, 1, 0).cross(SUN).normalize();
  for (const x of [0, 0.01, 0.37, 5.123]) {
    lookAlong(light, x, 1, SUN, 34);
    const texels = light.target.position.dot(right) / 0.03;
    expect(texels).toBeCloseTo(Math.round(texels), 4);
    expect(light.position.distanceTo(light.target.position)).toBeCloseTo(34);
  }
});

it('finds the line of three in which the sun comes in', () => {
  expect(ShaderChunk.lights_fragment_begin.split('getDirectionalLightInfo( directionalLight, directLight );')).toHaveLength(2);
});
