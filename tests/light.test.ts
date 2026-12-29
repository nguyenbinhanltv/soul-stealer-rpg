import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { BIOME_ORDER } from '../src/game/config';
import { Environment } from '../src/render/environment';
import { GRAINS } from '../src/render/grain';
import { Haze } from '../src/render/haze';
import { PALETTES } from '../src/render/palette';
import { EARTH, lightTowards, seasonAt, SeasonLight, skyLightOf } from '../src/render/season';
import type { RenderContext } from '../src/render/contracts';
import { createDiorama } from '../src/render/world/diorama';
import { createGreatBell } from '../src/render/world/greatBell';
import { openness, settleShade, shade } from '../src/render/shore/shade';
import { winding } from '../src/render/shore/waters';
import { LIT_LIMIT, stylize, type StylizeOptions } from '../src/render/stylized';

const up = new T.Vector3(0, 1, 0);
const sum = (v: T.Vector3) => v.x + v.y + v.z;

describe('the seasons of the open world', () => {
  it('lie where its paths lead', () => {
    expect(seasonAt(0, 76)).toBe('spring');
    expect(seasonAt(-60, 40)).toBe('summer');
    expect(seasonAt(20, -40)).toBe('autumn');
  });

  it('do not change back and forth under somebody who paces across a border', () => {
    let season = seasonAt(-20, 60);
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      const next = seasonAt(-28 + 3 * Math.sin(i), 60, season);
      if (next !== season) seen.push(next);
      season = next;
    }
    expect(seen).toEqual([]);
    expect(seasonAt(-33, 60, 'spring')).toBe('summer');
    expect(seasonAt(-23, 60, 'summer')).toBe('spring');
  });

  it('have an earth each', () => {
    expect(new Set(BIOME_ORDER.map((biome) => EARTH[biome].base)).size).toBe(BIOME_ORDER.length);
  });
});

describe('the light of the sky', () => {
  it('is the plain light still on level ground, so warnings read there as before', () => {
    for (const biome of BIOME_ORDER) {
      const { hemiSky, hemiIntensity } = PALETTES[biome];
      const light = lightTowards(skyLightOf(PALETTES[biome]), up);
      expect(light.x).toBeCloseTo(hemiSky.r * hemiIntensity, 2);
      expect(light.y).toBeCloseTo(hemiSky.g * hemiIntensity, 2);
      expect(light.z).toBeCloseTo(hemiSky.b * hemiIntensity, 2);
    }
  });

  it('comes from the side of the low sun and hardly from below, and is never less than nothing', () => {
    const sun = new T.Vector3(-0.26, 0.12, -0.96).normalize();
    for (const biome of BIOME_ORDER) {
      const light = skyLightOf(PALETTES[biome], true);
      expect(sum(lightTowards(light, sun))).toBeGreaterThan(sum(lightTowards(light, sun.clone().negate())));
      expect(sum(lightTowards(light, up))).toBeGreaterThan(sum(lightTowards(light, up.clone().negate())));
      for (let i = 0; i < 200; i++) {
        const { x, y, z } = lightTowards(light, new T.Vector3().setFromSphericalCoords(1, i * 0.0157, i * 2.4));
        expect(Math.min(x, y, z)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('goes from one season to the next together with the palette', () => {
    const light = new SeasonLight('spring', true),
      now = () => {
        light.update();
        return light.uniforms.uSkyLight.value.map((colour) => colour.toArray());
      },
      spring = now(),
      { mist } = light;
    light.turn('winter', null);
    light.blend(0);
    expect(now()).toEqual(spring);
    light.blend(1);
    const winter = new SeasonLight('winter', true);
    winter.update();
    expect(now()).toEqual(winter.uniforms.uSkyLight.value.map((colour) => colour.toArray()));
    light.turn('spring', null);
    light.blend(1);
    expect(now()).toEqual(spring);
    expect(light.mist).toBe(mist);
    light.power = 0.5;
    expect(now()[0][0]).toBeCloseTo(spring[0][0] / 2, 6);
  });
});

describe('scenery that is drawn as what it is', () => {
  function built(env: Environment, options: StylizeOptions) {
    const material = stylize(new T.MeshStandardMaterial(), env, options);
    const shader = { ...T.ShaderLib.standard, uniforms: {} } as unknown as T.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, null as never);
    return { material, shader, code: shader.fragmentShader, key: material.customProgramCacheKey() };
  }
  const rock: StylizeOptions = { detail: 0.7, snow: true, grain: 'stone' };

  it('is there only with its flag', () => {
    const plain = built(new Environment('spring', false, false), rock),
      without = built(new Environment('spring', false, false), { ...rock, grain: undefined });
    expect(plain.code).toBe(without.code);
    expect(plain.key).toBe(without.key);
    expect(plain.material.defines).toEqual(without.material.defines);
    expect(plain.code).not.toContain('uSkyLight');
    expect(new Environment('spring').season).toBeUndefined();
  });

  it('takes the light of the sky instead of the plain one, below the same limit', () => {
    const { code, shader, material } = built(new Environment('spring', false, true), rock);
    expect(code).toContain('irradiance += skyLight( stNormal );');
    expect(code).not.toContain('getHemisphereLightIrradiance( hemisphereLights[ i ]');
    expect(shader.uniforms).toHaveProperty('uSkyLight');
    expect(shader.uniforms).toHaveProperty('uFine');
    expect(material.defines!.ST_LIT_LIMIT).toBe(LIT_LIMIT.toFixed(3));
    // Whatever it adds to the light is added before the light is held down.
    expect(code.indexOf('stLit += skyLight(')).toBeGreaterThan(0);
    expect(code.indexOf('stLit += skyLight(')).toBeLessThan(code.indexOf('stLit *= min(1.0, ST_LIT_LIMIT'));
  });

  it('shares one shader for each kind of surface and no more', () => {
    const env = new Environment('spring', false, true),
      keys = GRAINS.map((grain) => built(env, { ...rock, grain }).key);
    expect(new Set(keys).size).toBe(GRAINS.length);
    expect(built(env, { ...rock, detail: 0.4 }).key).toBe(keys[0]);
    expect(built(new Environment('spring', false, false), rock).key).not.toBe(keys[0]);
  });

  describe('in the Tower', () => {
    /** A model with one part for each of these materials. */
    const parts = (...names: string[]) =>
      names.map((name) => {
        const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ name }));
        mesh.name = name;
        return mesh;
      });
    const stage = (scenery: boolean, assets: object) =>
      ({ env: new Environment('spring', false, scenery), scene: new T.Scene(), assets, quality: { level: 'high' } }) as unknown as RenderContext;
    /** The grain of every material in it, by name. */
    const grainsOf = ({ scene }: RenderContext) => {
      const found: Record<string, string[]> = {};
      scene.traverse((o) => {
        if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
          found[o.material.name] = GRAINS.filter((grain) => `ST_${grain.toUpperCase()}` in o.material.defines!);
      });
      return found;
    };

    it('its rack gives the great bell wood and stone, and bronze has no grain', () => {
      const assets = { parts: (_: string, node: string) => (node === 'bell_rack' ? parts('M_Stone', 'M_Wood', 'M_Bronze') : []), node: () => new T.Object3D(), anchors: () => [], instantiate: () => new T.Group() };
      const [plain, dressed] = [false, true].map((scenery) => {
        const ctx = stage(scenery, assets);
        createDiorama(ctx);
        const along = grainsOf(ctx);
        createGreatBell(ctx);
        return { along: Object.keys(along), all: grainsOf(ctx) };
      });
      expect(plain).toEqual({ along: [], all: { M_Stone: [], M_Wood: [], M_Bronze: [] } });
      // With the scenery its stone and its wood are drawn along with the stage: rock in a bank has the grain of stone.
      expect(dressed).toEqual({ along: ['M_Stone', 'M_Wood'], all: { M_Stone: ['bank'], M_Wood: ['wood'], M_Bronze: [] } });
    });

    it('its banks are earth where they are painted so, in the same draw as the rocks', () => {
      const ctx = stage(true, { instantiate: () => new T.Group().add(...parts('M_Stone', 'M_Wood', 'M_Stone', 'M_Leaf')), anchors: () => [], parts: () => [] });
      createDiorama(ctx);
      expect(grainsOf(ctx)).toEqual({ M_Stone: ['bank'], M_Wood: ['wood'], M_Leaf: [] });
      expect(ctx.scene.children[0].children).toHaveLength(3);
      expect(built(ctx.env, { ...rock, grain: 'bank' }).code).toContain('vColor.b');
    });
  });
});

it('lets the haze lie on the ground in every shader that knows fog', () => {
  const haze = new Haze();
  haze.density = 0.02;
  haze.mist = 1.5;
  expect(haze.density).toBe(0.02);
  // The two numbers that three hands to a shader.
  expect([haze.near, haze.far]).toEqual([0.02, 1.5]);
  expect(T.ShaderChunk.fog_vertex).toContain('vFogHeight =');
  expect(T.ShaderChunk.fog_fragment).toContain('vFogHeight');
  expect(T.ShaderChunk.fog_fragment).not.toContain('smoothstep( fogNear, fogFar');
  // It begins behind what the camera looks at, whatever the season, so a fight stays out of it.
  expect(T.ShaderChunk.fog_fragment).toContain('max( 0.0, vFogDepth - fogBegins )');
  // The other kind of fog, which is there without the flag, stays as it was.
  expect(T.ShaderChunk.fog_fragment).toContain('1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )');
});

describe('shade that is baked into a set', () => {
  /** A level floor and a wall at one end of it. */
  function cleft() {
    const floor = new T.PlaneGeometry(4, 4, 8, 8).rotateX(-Math.PI / 2).toNonIndexed(),
      wall = new T.PlaneGeometry(4, 4, 8, 8).translate(0, 2, -2).toNonIndexed();
    const shape = new T.BufferGeometry();
    for (const name of ['position', 'normal'])
      shape.setAttribute(name, new T.Float32BufferAttribute([...floor.getAttribute(name).array, ...wall.getAttribute(name).array], 3));
    return shape;
  }

  it('is deepest where two walls meet, and none where nothing stands in the way', () => {
    const shape = cleft(),
      at = shape.getAttribute('position'),
      open = openness(shape, -Infinity),
      mean = (which: (x: number, y: number, z: number) => boolean) => {
        const all = [...open].filter((_, i) => which(at.getX(i), at.getY(i), at.getZ(i)));
        return all.reduce((a, b) => a + b) / all.length;
      };
    expect([...open].every((light) => light >= 0 && light <= 1)).toBe(true);
    const near = mean((_, y, z) => Math.abs(y) < 0.01 && z < -1.4),
      far = mean((_, y, z) => Math.abs(y) < 0.01 && z > 1);
    expect(near).toBeLessThan(0.85);
    expect(far).toBeGreaterThan(0.97);
  });

  it('counts the ground a body stands on, and leaves its own colours underneath', () => {
    const ball = new T.SphereGeometry(1, 16, 12),
      at = ball.getAttribute('position'),
      floating = openness(ball, -Infinity),
      standing = openness(ball, -1),
      lowest = Array.from({ length: at.count }, (_, i) => i).filter((i) => at.getY(i) < -0.7);
    expect(lowest.every((i) => standing[i] < floating[i])).toBe(true);
    ball.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(at.count * 3).fill(0.5), 3));
    const color = shade(ball, -1).getAttribute('color');
    lowest.forEach((i) => expect(color.getX(i)).toBeCloseTo(standing[i] * 0.5, 5));
  });

  it('lies around whatever stands on the ground, once for each', () => {
    const painted: number[][] = [],
      strengths: number[] = [];
    const spot = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
    const page = globalThis.document;
    globalThis.document = { createElement: () => ({ getContext: () => spot }) } as unknown as Document;
    try {
      const ground = {
        globalAlpha: 1,
        drawImage(_: unknown, ...box: number[]) {
          painted.push(box);
          strengths.push(ground.globalAlpha);
        },
      };
      settleShade(ground as unknown as CanvasRenderingContext2D, [
        [10, -4, 2, 0.5],
        [0, 0, 1, 0.3],
      ]);
      expect(ground.globalAlpha).toBe(1);
    } finally {
      globalThis.document = page;
    }
    expect(painted).toEqual([
      [8, -6, 4, 4],
      [-1, -1, 2, 2],
    ]);
    expect(strengths).toEqual([0.5, 0.3]);
  });
});

it('winds the banks of the lake only outwards, so no water is lost where one may walk', () => {
  const at = winding(60, 12).getAttribute('position'),
    banks = Array.from({ length: at.count }, (_, i) => Math.abs(at.getZ(i))).filter((z) => z > 5.9);
  expect(Math.min(...banks)).toBeGreaterThanOrEqual(6);
  expect(Math.max(...banks)).toBeLessThan(7.2);
  expect(new Set(banks.map((z) => z.toFixed(1))).size).toBeGreaterThan(4);
});
