/** The ronin's scarf: two strips of crimson cloth that trail from the knot at his neck. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshDepthMaterial, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { LAYER_REFLECT } from '../contracts';
import type { Environment } from '../environment';
import { fxOf, stylize, type FxUniforms } from '../stylized';
import { ACROSS, ClothStrip, SEGMENTS, type Air, type Capsule, type Roof, type StripShape } from './cloth';
import { addAfter, extendShader } from './patch';

/** Longest simulated step. Frames are divided into equal steps, so the cloth never lags behind the body. */
const STEP = 1 / 240;
/** Steps that let the cloth fall into place before it is first seen. */
const SETTLING = 480;
/** Faster than anything in the game moves: a jump, not a motion. */
const JUMP_SPEED = 45;
/** Metres per second of air at which the waves in the cloth are at their fastest and largest. */
const TOP_FLOW = 8;

/** Drawn vertices along and across a strip. */
const ROWS = SEGMENTS * 4;
const COLUMNS = 9;
const VERTICES = (ROWS + 1) * COLUMNS;

const STRIPS: readonly StripShape[] = [
  { length: 1.2, width: (s) => 0.085 + 0.125 * s ** 0.75, seed: 0, spread: 2.2 },
  { length: 0.98, width: (s) => 0.08 + 0.105 * s ** 0.75, seed: 2.4, spread: -2.2 },
];

/** Share of the strip's length at which each column of vertices ends: a worn, slightly torn hem. */
const HEMS: readonly (readonly number[])[] = [
  [1, 0.985, 0.96, 0.982, 0.99, 0.942, 0.955, 0.972, 0.95],
  [0.945, 0.962, 0.985, 0.995, 0.958, 0.978, 1, 0.985, 0.968],
];
/** The cloth is whole up to here. */
const TORN_FROM = 0.86;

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

/** Weights that place every drawn vertex on a smooth surface through the simulated points. */
class Skin {
  private readonly rows = new Uint16Array(VERTICES * 4);
  private readonly along = new Float32Array(VERTICES * 4);
  private readonly across = new Float32Array(COLUMNS * 3);

  constructor(hem: readonly number[]) {
    for (let c = 0; c < COLUMNS; c++) {
      const u = c / (COLUMNS - 1);
      this.across.set([(1 - u) * (1 - 2 * u), 4 * u * (1 - u), u * (2 * u - 1)], c * 3);
      for (let r = 0; r <= ROWS; r++) {
        const s = r / ROWS;
        const t = (s < TORN_FROM ? s : TORN_FROM + ((s - TORN_FROM) / (1 - TORN_FROM)) * (hem[c] - TORN_FROM)) * SEGMENTS;
        const row = Math.min(SEGMENTS - 1, Math.floor(t));
        const f = t - row;
        const i = (r * COLUMNS + c) * 4;
        // Catmull-Rom through four neighbouring rows.
        this.along.set(
          [((2 - f) * f - 1) * f * 0.5, ((3 * f - 5) * f * f + 2) * 0.5, ((4 - 3 * f) * f + 1) * f * 0.5, (f - 1) * f * f * 0.5],
          i,
        );
        for (let k = 0; k < 4; k++) this.rows[i + k] = Math.min(SEGMENTS, Math.max(0, row - 1 + k)) * ACROSS * 3;
      }
    }
  }

  write(points: Float32Array, out: Float32Array, start: number): void {
    const { rows, along, across } = this;
    for (let v = 0; v < VERTICES; v++) {
      const column = (v % COLUMNS) * 3;
      let x = 0;
      let y = 0;
      let z = 0;
      for (let k = v * 4; k < v * 4 + 4; k++) {
        const row = rows[k];
        for (let c = 0; c < ACROSS; c++) {
          const weight = along[k] * across[column + c];
          const p = row + c * 3;
          x += points[p] * weight;
          y += points[p + 1] * weight;
          z += points[p + 2] * weight;
        }
      }
      const o = start + v * 3;
      out[o] = x;
      out[o + 1] = y;
      out[o + 2] = z;
    }
  }
}

/** Normals from the neighbours of every vertex in the grid. */
function writeNormals(position: Float32Array, normal: Float32Array, start: number): void {
  for (let r = 0; r <= ROWS; r++) {
    const up = Math.max(0, r - 1) * COLUMNS;
    const down = Math.min(ROWS, r + 1) * COLUMNS;
    for (let c = 0; c < COLUMNS; c++) {
      const a = start + (up + c) * 3;
      const b = start + (down + c) * 3;
      const l = start + (r * COLUMNS + Math.max(0, c - 1)) * 3;
      const k = start + (r * COLUMNS + Math.min(COLUMNS - 1, c + 1)) * 3;
      const ax = position[b] - position[a];
      const ay = position[b + 1] - position[a + 1];
      const az = position[b + 2] - position[a + 2];
      const bx = position[k] - position[l];
      const by = position[k + 1] - position[l + 1];
      const bz = position[k + 2] - position[l + 2];
      const x = ay * bz - az * by;
      const y = az * bx - ax * bz;
      const z = ax * by - ay * bx;
      const size = Math.sqrt(x * x + y * y + z * z) || 1;
      const o = start + (r * COLUMNS + c) * 3;
      normal[o] = x / size;
      normal[o + 1] = y / size;
      normal[o + 2] = z / size;
    }
  }
}

function clothGeometry(tone: Color): BufferGeometry {
  const count = VERTICES * STRIPS.length;
  const color = new Float32Array(count * 3);
  const index: number[] = [];
  STRIPS.forEach((_, s) => {
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        const v = s * VERTICES + r * COLUMNS + c;
        const t = r / ROWS;
        // Dark where it leaves the knot, soiled at the hem, with a darker selvedge and the trace of old folds.
        const edge = Math.abs(c / (COLUMNS - 1) - 0.5) * 2;
        const fold = c % 3 === 1 ? 0.88 : 1;
        const shade = (0.5 + 0.5 * Math.min(1, t * 4)) * (1 - 0.35 * Math.max(0, t - 0.8) / 0.2) * (1 - 0.25 * edge ** 6) * fold * (s ? 0.84 : 1);
        color.set([tone.r * shade, tone.g * shade, tone.b * shade], v * 3);
        if (r < ROWS && c < COLUMNS - 1) index.push(v, v + COLUMNS, v + 1, v + 1, v + COLUMNS, v + COLUMNS + 1);
      }
    }
  });
  const geometry = new BufferGeometry();
  for (const name of ['position', 'normal']) {
    const attribute = new BufferAttribute(new Float32Array(count * 3), 3);
    attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
  }
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

export class Scarf {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly fx: FxUniforms;
  private readonly depth: MeshDepthMaterial;
  private readonly strips = STRIPS.map((shape) => new ClothStrip(shape));
  private readonly skins = HEMS.map((hem) => new Skin(hem));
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

  /** `knots` are the sockets the strips hang from, his left one first. */
  constructor(
    private readonly env: Environment,
    private readonly knots: readonly [Object3D, Object3D],
    private readonly obstacles: Obstacles,
    tone: Color,
  ) {
    this.lastObstacles = copyObstacles(obstacles);
    this.moving = copyObstacles(obstacles);
    const material = translucent(stylize(new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: DoubleSide }), env, { rim: 0.35, fx: true }));
    this.fx = fxOf(material);
    this.mesh = new Mesh(clothGeometry(tone), material);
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
    this.strips.forEach((strip, i) => {
      const start = i * VERTICES * 3;
      this.skins[i].write(strip.points, position.array as Float32Array, start);
      writeNormals(position.array as Float32Array, normal.array as Float32Array, start);
    });
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }
}
