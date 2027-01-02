/** Damage numbers. Quick blows on one target add up in a single number, so the screen never fills with digits. */
import { Color, PlaneGeometry } from 'three';
import { isBoss } from '../../game/config';
import type { DamageSource, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { TRAIT_COLORS } from '../palette';
import { LiveBatch } from './batch';
import { CELL_HEIGHT, CELL_WIDTH, CELLS, createGlyphs, STAR } from './glyphs';
import type { Kit } from './kit';
import { clamp01, easeOut, rand, smooth } from './math';
import { Pool, progress, type Timed } from './pool';
import { COLORS, effectMaterial, ORDER } from './shading';

const MAX_NUMBERS = 26;
const MAX_DIGITS = 5;
const MAX_VALUE = 10 ** MAX_DIGITS - 1;
/** Blows this close together on the same enemy join one number. */
const JOIN = 0.24;
const LIFE = 0.72;
/** Height of a digit as a share of the view height. */
const SIZE = 0.030;
const CRIT_SIZE = 0.050;
/** A blade that undoes what it strikes: the number is this much larger and has a star before it. */
const STRONG = 1.22;
const PLAYER = -1;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // world position, height as a share of the view
attribute vec4 aGlyph;  // offset in heights, digit, opacity
attribute vec3 aTint;
uniform float uSpan;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  float unit = -c.z * uSpan * aPlace.w;
  c.xy += (position.xy * vec2(${(CELL_WIDTH / CELL_HEIGHT).toFixed(5)}, 1.0) + aGlyph.xy) * unit;
  vUv = vec2((aGlyph.z + uv.x) / ${CELLS.toFixed(1)}, uv.y);
  vTint = vec4(aTint, aGlyph.w);
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D tGlyphs;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vec2 ink = texture2D(tGlyphs, vUv, -0.6).rg;
  float face = smoothstep(0.32, 0.68, ink.r);
  float body = smoothstep(0.18, 0.62, ink.g);
  if (body <= 0.004) discard;
  paint(mix(vec3(0.004, 0.007, 0.012), vTint.rgb, face) * body * vTint.a, body * vTint.a * mix(0.82, 1.0, face));
}
`;

interface Floater extends Timed {
  target: number;
  value: number;
  text: string;
  crit: boolean;
  strong: boolean;
  /** When the last blow was added; the number swells again. */
  struck: number;
  x: number;
  y: number;
  z: number;
  drift: number;
  readonly tint: Color;
}

const FACE = new Color(1.12, 1.12, 1.12);
/** What he strikes himself, unlike what flies for him. */
const HANDS: ReadonlySet<DamageSource> = new Set<DamageSource>(['katana', 'halfmoon', 'turned', 'parry', 'issen', 'crescent', 'rumble', 'burst', 'quake', 'chain', 'star', 'grand', 'unseal']);
const BLADE_FACE = COLORS.soul.clone().lerp(new Color(1, 1, 1), 0.42).multiplyScalar(1.12);
/** Most of the blow went into a shield. */
const WARD_FACE = TRAIT_COLORS.aegis.clone().multiplyScalar(0.72);
const HURT_FACE = new Color(1.5, 0.2, 0.12);

export function createNumbers(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const { anchors, camera } = ctx;
  const glyphs = createGlyphs();
  const span = { value: 0.5 };
  const batch = new LiveBatch(ctx.scene, {
    name: 'numbers',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('numbers', { uNoise: uniforms.uNoise, tGlyphs: { value: glyphs.texture }, uSpan: span }, VERTEX, FRAGMENT, { depthTest: false }),
    layout: { aPlace: 4, aGlyph: 4, aTint: 3 },
    capacity: MAX_NUMBERS * (MAX_DIGITS + 1),
    order: ORDER.number,
  });
  const pool = new Pool<Floater>(MAX_NUMBERS, () => ({ born: 0, life: LIFE, target: 0, value: 0, text: '', crit: false, strong: false, struck: 0, x: 0, y: 0, z: 0, drift: 0, tint: new Color() }));

  const write = (item: Floater, value: number) => {
    item.value = value;
    item.text = String(Math.min(MAX_VALUE, Math.max(1, Math.round(value))));
  };

  const show = (target: number, damage: number, crit: boolean, strong: boolean, x: number, y: number, z: number, side: number, tint: Color) => {
    const { now } = clock;
    for (const item of pool.items) {
      if (item.target !== target || progress(item, now) < 0 || now - item.struck > JOIN) continue;
      write(item, item.value + damage);
      item.crit ||= crit;
      item.strong ||= strong;
      item.struck = now;
      // Stay readable for a moment after the last blow.
      item.born = Math.max(item.born, now - LIFE * 0.3);
      return;
    }
    const item = pool.take(now, crit ? LIFE * 1.2 : LIFE);
    item.target = target;
    write(item, damage);
    item.crit = crit;
    item.strong = strong;
    item.struck = now;
    item.x = x;
    item.y = y;
    item.z = z;
    item.drift = side * rand(0.5, 0.9) + rand(-0.15, 0.15);
    item.tint.copy(tint);
  };

  const hit = (e: Extract<GameEvent, { type: 'hit' }>) => {
    show(e.enemyId, e.damage, e.crit, e.strong, e.x, e.y + 0.95, e.z, e.dirX < 0 ? -1 : 1, e.warded ? WARD_FACE : HANDS.has(e.source) ? FACE : BLADE_FACE);
  };

  return {
    name: 'vfx.numbers',
    onEvent(event, sim) {
      // The last stroke is not one that could be counted.
      if (event.type === 'hit' && event.source === 'issen' && sim.enemies.some((enemy) => enemy.id === event.enemyId && isBoss(enemy) && enemy.anim === 'death')) return;
      if (event.type === 'hit') hit(event);
      else if (event.type === 'playerHit') show(PLAYER, event.damage, false, false, anchors.hat.x, anchors.hat.y + 0.35, anchors.hat.z, event.dirX < 0 ? -1 : 1, HURT_FACE);
    },
    update() {
      const { now } = clock;
      const { data } = batch;
      span.value = 2 * Math.tan((camera.fov * Math.PI) / 360);
      for (const item of pool.items) {
        const t = progress(item, now);
        if (t < 0) continue;
        const age = now - item.born;
        const punch = clamp01((now - item.struck) / 0.13);
        const size = (item.crit ? CRIT_SIZE : SIZE) * (item.strong ? STRONG : 1) * (1 + (item.crit ? 0.75 : 0.45) * (1 - easeOut(punch))) * smooth(0, 0.03, age + 0.012);
        const opacity = 1 - smooth(0.62, 1, t);
        const x = item.x + item.drift * easeOut(age / 0.7, 2);
        const y = item.y + 2.1 * age - 1.9 * age * age;
        const { text } = item;
        const first = item.strong ? -1 : 0;
        const glyphAt = (d: number) => (d < 0 ? STAR : text.charCodeAt(d) - 48);
        let width = 0;
        for (let d = first; d < text.length; d++) width += glyphs.advance[glyphAt(d)];
        let pen = -width / 2;
        for (let d = first; d < text.length; d++) {
          const digit = glyphAt(d);
          const advance = glyphs.advance[digit];
          let i = batch.next();
          data[i++] = x;
          data[i++] = y;
          data[i++] = item.z;
          data[i++] = size;
          data[i++] = pen + advance / 2;
          data[i++] = 0;
          data[i++] = digit;
          data[i++] = opacity;
          data[i++] = item.tint.r;
          data[i++] = item.tint.g;
          data[i++] = item.tint.b;
          pen += advance;
        }
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
      glyphs.dispose();
    },
  };
}
