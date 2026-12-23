/** The ronin's scarf: two strips of torn cloth that trail from the knot at his neck. */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshDepthMaterial, MeshStandardMaterial, Vector3, type Color, type Object3D } from 'three';
import { LAYER_REFLECT } from '../contracts';
import type { Environment } from '../environment';
import { fxOf, stylize, type FxUniforms } from '../stylized';
import { ACROSS, ClothStrip, SEGMENTS, type Air, type Capsule, type Roof, type StripShape } from './cloth';
import { addAfter, extendShader } from './patch';
import type { Part } from './weld';

/** Longest simulated step. Frames are divided into equal steps, so the cloth never lags behind the body. */
const STEP = 1 / 240;
/** Steps that let the cloth fall into place before it is first seen. */
const SETTLING = 480;
/** Faster than anything in the game moves: a jump, not a motion. */
const JUMP_SPEED = 45;
/** Metres per second of air at which the waves in the cloth are at their fastest and largest. */
const TOP_FLOW = 8;

const STRIPS: readonly StripShape[] = [
  { length: 1.3, width: (s) => 0.11 + 0.14 * s ** 0.75, seed: 0, spread: 2.2 },
  { length: 1, width: (s) => 0.11 + 0.12 * s ** 0.75, seed: 2.4, spread: -2.2 },
];

/** Light from behind that shines through the cloth, as a share of what falls on it. */
const THROUGH = 0.6;

/** Lets a lit back show through, which keeps the crimson alive against the light. */
const translucent = (material: MeshStandardMaterial) =>
  extendShader(material, 'through', (shader) =>
    addAfter(
      shader,
      'fragmentShader',
      '#include <lights_fragment_end>',
      /* glsl */ `#if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb)
        * (${THROUGH.toFixed(2)} * saturate(-dot(normal, directionalLights[0].direction)));
      #endif`,
    ),
  );

/** What the cloth may not pass through, in world space. */
export interface Obstacles {
  body: Capsule[];
  hat: Roof;
}

const copyObstacles = ({ body, hat }: Obstacles): Obstacles => ({
  body: body.map(({ a, b, radius }) => ({ a: a.clone(), b: b.clone(), radius })),
  hat: { center: hat.center.clone(), up: hat.up.clone(), radius: hat.radius },
});

/** Rows of points that shape the cloth at any one place. */
const ALONG = 4;

/** Places every vertex of a flat strip on a smooth surface through the simulated points. */
class Skin {
  readonly count: number;
  private readonly rows: Uint16Array;
  /** Weights of the four nearest rows, and how fast they change down the strip. */
  private readonly along: Float32Array;
  private readonly down: Float32Array;
  /** The same for the three points of a row, across the strip. */
  private readonly across: Float32Array;
  private readonly aside: Float32Array;

  /** The strip lies in its own space as it was cut: across it runs X, and down from where it is held -Y. */
  constructor(flat: BufferGeometry) {
    const { position } = flat.attributes;
    flat.computeBoundingBox();
    const { min, max } = flat.boundingBox!;
    this.count = position.count;
    this.rows = new Uint16Array(this.count * ALONG);
    this.along = new Float32Array(this.count * ALONG);
    this.down = new Float32Array(this.count * ALONG);
    this.across = new Float32Array(this.count * ACROSS);
    this.aside = new Float32Array(this.count * ACROSS);
    for (let v = 0; v < this.count; v++) {
      const u = (position.getX(v) - min.x) / (max.x - min.x);
      const t = ((max.y - position.getY(v)) / (max.y - min.y)) * SEGMENTS;
      const row = Math.min(SEGMENTS - 1, Math.floor(t));
      const f = t - row;
      this.across.set([(1 - u) * (1 - 2 * u), 4 * u * (1 - u), u * (2 * u - 1)], v * ACROSS);
      this.aside.set([4 * u - 3, 4 - 8 * u, 4 * u - 1], v * ACROSS);
      // Catmull-Rom through four neighbouring rows.
      this.along.set([((2 - f) * f - 1) * f * 0.5, ((3 * f - 5) * f * f + 2) * 0.5, ((4 - 3 * f) * f + 1) * f * 0.5, (f - 1) * f * f * 0.5], v * ALONG);
      this.down.set([((4 - 3 * f) * f - 1) * 0.5, (9 * f - 10) * f * 0.5, ((8 - 9 * f) * f + 1) * 0.5, (3 * f - 2) * f * 0.5], v * ALONG);
      for (let k = 0; k < ALONG; k++) this.rows[v * ALONG + k] = Math.min(SEGMENTS, Math.max(0, row - 1 + k)) * ACROSS * 3;
    }
  }

  write(points: Float32Array, position: Float32Array, normal: Float32Array, start: number): void {
    const { across, along, aside, count, down, rows } = this;
    for (let v = 0; v < count; v++) {
      const column = v * ACROSS;
      let x = 0;
      let y = 0;
      let z = 0;
      let ax = 0;
      let ay = 0;
      let az = 0;
      let bx = 0;
      let by = 0;
      let bz = 0;
      for (let k = v * ALONG; k < v * ALONG + ALONG; k++) {
        for (let c = 0; c < ACROSS; c++) {
          const p = rows[k] + c * 3;
          const at = along[k] * across[column + c];
          const a = down[k] * across[column + c];
          const b = along[k] * aside[column + c];
          x += points[p] * at;
          y += points[p + 1] * at;
          z += points[p + 2] * at;
          ax += points[p] * a;
          ay += points[p + 1] * a;
          az += points[p + 2] * a;
          bx += points[p] * b;
          by += points[p + 1] * b;
          bz += points[p + 2] * b;
        }
      }
      const o = (start + v) * 3;
      position[o] = x;
      position[o + 1] = y;
      position[o + 2] = z;
      // Down the strip times across it.
      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;
      const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      normal[o] = nx / size;
      normal[o + 1] = ny / size;
      normal[o + 2] = nz / size;
    }
  }
}

function clothGeometry(flats: readonly BufferGeometry[]): BufferGeometry {
  const count = flats.reduce((sum, { attributes }) => sum + attributes.position.count, 0);
  const uv = new Float32Array(count * 2);
  const index: number[] = [];
  let start = 0;
  for (const { attributes, index: order } of flats) {
    const { position, uv: spots } = attributes;
    for (let v = 0; v < position.count; v++) uv.set([spots.getX(v), spots.getY(v)], (start + v) * 2);
    for (let i = 0; i < order!.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => order!.getX(i + k));
      const turn = (position.getX(b) - position.getX(a)) * (position.getY(c) - position.getY(a)) - (position.getX(c) - position.getX(a)) * (position.getY(b) - position.getY(a));
      // Every triangle has to face the way its normals point.
      index.push(start + a, start + (turn > 0 ? b : c), start + (turn > 0 ? c : b));
    }
    start += position.count;
  }
  const geometry = new BufferGeometry();
  for (const name of ['position', 'normal']) {
    const attribute = new BufferAttribute(new Float32Array(count * 3), 3);
    attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

export class Scarf {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly fx: FxUniforms;
  private readonly depth: MeshDepthMaterial;
  private readonly strips = STRIPS.map((shape) => new ClothStrip(shape));
  private readonly skins: readonly Skin[];
  private readonly holds = STRIPS.map(() => new Vector3());
  private readonly lastHolds = STRIPS.map(() => new Vector3());
  private readonly side = new Vector3(1, 0, 0);
  private readonly lastSide = new Vector3(1, 0, 0);
  private readonly lastObstacles: Obstacles;
  private readonly moving: Obstacles;
  private readonly air: Air = { wind: new Vector3(), phase: 0, rate: 0, swell: 0, aside: new Vector3(1, 0, 0), carry: new Vector3(), ahead: new Vector3(0, 0, 1) };
  private flow = 0;
  private readonly travel = new Vector3();
  private readonly hold = new Vector3();
  private readonly across = new Vector3();
  private hung = false;

  /** `ends` are the strips laid out flat, and `knots` the sockets they hang from, his left one first. */
  constructor(
    private readonly env: Environment,
    ends: readonly Part[],
    private readonly knots: readonly [Object3D, Object3D],
    private readonly obstacles: Obstacles,
    tone: Color,
  ) {
    this.lastObstacles = copyObstacles(obstacles);
    this.moving = copyObstacles(obstacles);
    this.skins = ends.map(({ geometry }) => new Skin(geometry));
    const material = translucent(stylize(new MeshStandardMaterial({ color: tone, map: ends[0].material.map, roughness: 0.82, side: DoubleSide }), env, { rim: 0.35, fx: true }));
    this.fx = fxOf(material);
    this.mesh = new Mesh(clothGeometry(ends.map(({ geometry }) => geometry)), material);
    this.mesh.name = 'scarf';
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    // Seen from the lamp the cloth stands a hand's breadth back, or a sheet this thin would shade itself in specks.
    this.depth = new MeshDepthMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 20000 });
    this.mesh.customDepthMaterial = this.depth;
    // Its vertices are in world space and move every frame.
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(LAYER_REFLECT);
  }

  /**
   * Call once the sockets and the obstacles are in place for this frame. `ahead`
   * is where the ronin faces, and `show` from 0 to 1 sends a wind that spreads the
   * scarf out beside him, for the title.
   */
  update(dt: number, ahead: Vector3, show: number): void {
    const { holds, lastHolds, side, travel, strips } = this;
    this.knots.forEach((knot, i) => holds[i].setFromMatrixPosition(knot.matrixWorld));
    side.subVectors(holds[0], holds[1]).normalize();
    travel.subVectors(holds[0], lastHolds[0]);
    if (!this.hung) {
      strips.forEach((strip, i) => strip.reset(holds[i], side, ahead));
      travel.set(0, 0, 0);
      this.remember();
      this.blow(STEP, ahead, show);
      this.simulate(SETTLING * STEP, SETTLING);
      this.hung = true;
    } else if (travel.length() > Math.max(1, JUMP_SPEED * dt)) {
      for (const strip of strips) strip.shift(travel.x, travel.y, travel.z);
      travel.set(0, 0, 0);
      this.remember();
    }
    if (dt > 0) {
      this.blow(dt, ahead, show);
      this.simulate(dt, Math.ceil(dt / STEP));
      this.remember();
    }
    this.draw();
  }

  /** Lets the cloth fall into place anew in the next update. */
  hang(): void {
    this.hung = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.depth.dispose();
  }

  /** Moves the cloth while hold and obstacles go from where they were to where they are. */
  private simulate(dt: number, steps: number): void {
    const { across, air, hold, holds, lastHolds, lastSide, moving, side, strips } = this;
    for (let n = 1; n <= steps; n++) {
      const t = n / steps;
      across.lerpVectors(lastSide, side, t).normalize();
      this.moveObstacles(t);
      for (let i = 0; i < strips.length; i++) {
        strips[i].step(dt / steps, hold.lerpVectors(lastHolds[i], holds[i], t), across, air, moving.body, moving.hat);
      }
    }
  }

  /** Places the obstacles where they were a part of the way through this frame. */
  private moveObstacles(t: number): void {
    const { body, hat } = this.obstacles;
    const { body: lastBody, hat: lastHat } = this.lastObstacles;
    for (let i = 0; i < body.length; i++) {
      this.moving.body[i].a.lerpVectors(lastBody[i].a, body[i].a, t);
      this.moving.body[i].b.lerpVectors(lastBody[i].b, body[i].b, t);
    }
    this.moving.hat.center.lerpVectors(lastHat.center, hat.center, t);
    this.moving.hat.up.lerpVectors(lastHat.up, hat.up, t).normalize();
  }

  /** Works out the air around the cloth: the season's wind, a lee that carries it off his back, and his own speed. */
  private blow(dt: number, ahead: Vector3, show: number): void {
    const { air, side, travel } = this;
    const { x, y: gust, z } = this.env.uniforms.uWind.value;
    const strength = Math.hypot(x, z);
    air.wind.set(x, 0, z).multiplyScalar(2.2).addScaledVector(ahead, -0.8 - strength * 1.2);
    air.wind.addScaledVector(side, show * (2 + 1.4 * gust));
    air.wind.y = 0.35 + 0.6 * gust;
    air.ahead.copy(ahead);
    air.carry.copy(travel).divideScalar(dt);
    const flowX = air.wind.x - air.carry.x;
    const flowZ = air.wind.z - air.carry.z;
    this.flow += (Math.min(TOP_FLOW, Math.hypot(flowX, flowZ)) - this.flow) * (1 - Math.exp(-6 * dt));
    air.rate = 2.2 + 1.2 * this.flow;
    air.swell = 0.3 + 0.7 * (this.flow / TOP_FLOW);
    air.phase += dt * air.rate;
    air.aside.set(-flowZ, 0, flowX).normalize();
  }

  private remember(): void {
    this.holds.forEach((hold, i) => this.lastHolds[i].copy(hold));
    this.lastSide.copy(this.side);
    this.obstacles.body.forEach(({ a, b }, i) => {
      this.lastObstacles.body[i].a.copy(a);
      this.lastObstacles.body[i].b.copy(b);
    });
    this.lastObstacles.hat.center.copy(this.obstacles.hat.center);
    this.lastObstacles.hat.up.copy(this.obstacles.hat.up);
  }

  private draw(): void {
    const { position, normal } = this.mesh.geometry.attributes as Record<string, BufferAttribute>;
    let start = 0;
    this.strips.forEach((strip, i) => {
      this.skins[i].write(strip.points, position.array as Float32Array, normal.array as Float32Array, start);
      start += this.skins[i].count;
    });
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }
}
