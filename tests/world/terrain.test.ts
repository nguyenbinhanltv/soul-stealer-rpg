import { Color, MeshStandardMaterial, ShaderLib, SRGBColorSpace, UniformsUtils, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { Environment } from '../../src/render/environment';
import { EXTENT } from '../../src/render/shore/ground';
import { survey } from '../../src/render/shore/survey';
import { stylize } from '../../src/render/stylized';
import { PLAN, TERRAIN, TERRAIN_SURFACE, terrainUniforms } from '../../src/render/terrain';
import { camps, distance, places, trails, type Point } from '../../src/world/shore';

const clear = [...camps, ...Object.values(places)],
  plan = survey(trails('shore', false), clear),
  { data, width } = plan.image as { data: Uint8Array; width: number };
/** Metres from the nearest trail, and how thickly it grows, as the plan has it where `p` is. */
const read = (p: Point) => {
  const at = (v: number) => Math.floor(((v + EXTENT / 2) / EXTENT) * width),
    i = (at(p.z) * width + at(p.x)) * 4;
  return { trail: (data[i] / 255) * PLAN.reach, grows: data[i + 1] / 255 };
};

it('finds every trail where the ink map has it', () => {
  for (const way of trails('shore', false))
    for (let k = 1; k < way.length; k++)
      for (const t of [0, 0.3, 0.7, 1]) {
        const p = { x: way[k - 1].x + (way[k].x - way[k - 1].x) * t, z: way[k - 1].z + (way[k].z - way[k - 1].z) * t };
        // Half a step to each side, and no more.
        expect(read(p).trail).toBeLessThan(1);
      }
  // Far out in the corner there is none.
  expect(read({ x: 140, z: 100 }).trail).toBeCloseTo(PLAN.reach, 1);
});
it('keeps the ground bare wherever a fight has its place', () => {
  for (const c of clear) for (const [x, z] of [[0, 0], [3, 0], [0, -3]]) expect(read({ x: c.x + x, z: c.z + z }).grows).toBe(0);
  let some = 0;
  for (let x = -150; x < 150; x += 7) for (let z = -105; z < 105; z += 7) if (!clear.some((c) => distance(c, { x, z }) < 9)) some += read({ x, z }).grows / 1e3;
  expect(some).toBeGreaterThan(0.3);
});
it('has no colour in any season that means danger', () => {
  for (const [season, colours] of Object.entries(TERRAIN)) for (const [part, colour] of Object.entries(colours)) {
    // Single leaves and petals are no ground, and none lie where there is fighting.
    if (part === 'fallen') continue;
    // Red, orange and amber belong to a warning. Earth and straw are of these hues, but never as strong.
    const { h, s } = new Color(colour).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
    if (h < 0.2 || h > 0.86) expect(s, `${season} ${part}`).toBeLessThan(0.22);
  }
});
it('is a surface of its own, and only where the scenery is', () => {
  const program = (scenery: boolean, terrain: boolean) => {
    const material = stylize(new MeshStandardMaterial(), new Environment('spring', true, scenery), { detail: 1, grain: 'earth', ...(terrain && { terrain: { plan, size: EXTENT } }) }),
      shader = { ...ShaderLib.standard, uniforms: UniformsUtils.clone(ShaderLib.standard.uniforms) } as unknown as WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, null as unknown as WebGLRenderer);
    return { on: 'ST_TERRAIN' in material.defines!, key: material.customProgramCacheKey(), uniforms: shader.uniforms };
  };
  expect(program(true, true).on).toBe(true);
  expect(program(false, true).on).toBe(false);
  expect(program(true, true).key).not.toBe(program(true, false).key);
  expect(program(true, true).uniforms.uPlan.value).toBe(plan);
  // One colour for each of the three seasons of the shore.
  expect(program(true, true).uniforms.uGround_turf.value).toHaveLength(3);
});
it('holds the brush back in spring, summer and autumn, and not on snow', () => {
  // What judges chose who did not know which picture was which: see MAP_GRAPHICS_LOOP_STATE.md, rounds 22 and 24.
  expect(terrainUniforms({ plan, size: EXTENT }).uCalm.value.toArray()).toEqual([1, 1, 1]);
  expect(terrainUniforms({ plan, size: EXTENT, only: 'winter' }).uCalm.value.toArray()).toEqual([0, 0, 0]);
  // Strokes, pale tips, the edge of the turf, pebbles and what has fallen all ask for it, or one of them goes on shouting.
  expect(TERRAIN_SURFACE.split('stCalm').length - 1).toBeGreaterThan(11);
  // A trail through snow keeps one edge, and it is a hard one.
  const [, from, to] = /#ifdef ST_SNOW[^]*?stPath = 1\.0 - smoothstep\(([\d.]+), ([\d.]+), stFrom\)/.exec(TERRAIN_SURFACE)!;
  expect(Number(to) - Number(from)).toBeLessThan(0.2);
});
it('has the light of the picture on the ground of a fight: bleached straw in autumn, white snow in winter', () => {
  // Straw only where autumn is, and never under snow.
  expect(TERRAIN_SURFACE).toMatch(/#ifndef ST_SNOW\s+stSoilColour = mix\(stSoilColour, vec3\(0\.56, 0\.56, 0\.52\).*stSeasons\.z/);
  const material = stylize(new MeshStandardMaterial(), new Environment('winter'), { detail: 1, grain: 'earth' });
  const shader = { uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader } as unknown as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined as never);
  expect(shader.fragmentShader).toContain('#define ST_WHITE vec3(0.84, 0.77, 0.71)');
});
it('lays the turf of spring and summer as ink on pale ground, and sweeps ink over the ground of spring only', () => {
  expect(TERRAIN_SURFACE).toMatch(/stGreen \*= mix\(vec3\(1\.0\), mix\(vec3\(0\.44, 0\.50, 0\.58\), vec3\(0\.54, 0\.60, 0\.68\), stSeasons\.y\), stCalm \* \(1\.0 - stSeasons\.z\)\);/);
  expect(TERRAIN_SURFACE).toMatch(/stPale \*= .*\(1\.0 - stSeasons\.y\)/);
});
