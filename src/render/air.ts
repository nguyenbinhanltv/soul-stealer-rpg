/**
 * The wind as all that grows and hangs feels it: gusts that run over the ground, so that neighbours bend one after the
 * other and not each for itself. The gale of the Tower is the same wind, only harder, and from wherever it blows.
 */
import { MathUtils, Vector4, type IUniform, type Vector3 } from 'three';

/** Metres after which the gusts repeat. Every wave below fits into them a whole number of times, so nothing jumps there. */
const REPEATS = 96;
/** Metres a second at which a wind of strength 1 carries its gusts: with the might of the gale, as fast as the leaves run before it. */
const PACE = 6.4;
/** How far everything leans, and where to, once it has been asked to stand still. */
const HELD = { x: 0.24, z: 0.14 };

/** `bendAt`: how far a place gives way, 0.1 to 1.2, in shares of what the wind has. `phase` tells one leaf from the next. */
export const AIR_GLSL = /* glsl */ `
uniform vec4 uAir; // metres that the gusts have come, along x and z; and where the wind blows to, times its force
float bendAt(vec2 p, float phase) {
  vec2 q = (p - uAir.xy) * ${((2 * Math.PI) / REPEATS).toFixed(7)};
  float gust = 0.5 + 0.37 * sin(5.0 * q.x + 3.0 * q.y + 1.3 * sin(3.0 * q.y - 2.0 * q.x)) + 0.13 * sin(11.0 * q.x + 8.0 * q.y + sin(3.0 * q.x - 5.0 * q.y));
  return 0.2 + 0.88 * gust * gust + 0.1 * sin(31.0 * q.x + 17.0 * q.y + phase);
}
`;

export class Air {
  readonly uniforms: { uAir: IUniform<Vector4> } = { uAir: { value: new Vector4(0, 0, HELD.x, HELD.z) } };
  /** Nothing stirs, for whoever has asked for less motion. */
  still = false;
  /** Seconds that it has blown, for cloth that is moved by the processor. */
  time = 0;

  update(wind: Vector3, dt: number): void {
    const air = this.uniforms.uAir.value;
    if (this.still) {
      air.z = HELD.x;
      air.w = HELD.z;
      return;
    }
    this.time += dt;
    const { euclideanModulo } = MathUtils;
    air.set(euclideanModulo(air.x + wind.x * PACE * dt, REPEATS), euclideanModulo(air.y + wind.z * PACE * dt, REPEATS), wind.x, wind.z);
  }

  /** The same as in the shaders. */
  bendAt(x: number, z: number, phase = 0): number {
    const air = this.uniforms.uAir.value;
    const turn = (2 * Math.PI) / REPEATS;
    const [a, b] = [(x - air.x) * turn, (z - air.y) * turn];
    const { sin } = Math;
    const gust = 0.5 + 0.37 * sin(5 * a + 3 * b + 1.3 * sin(3 * b - 2 * a)) + 0.13 * sin(11 * a + 8 * b + sin(3 * a - 5 * b));
    return 0.2 + 0.88 * gust * gust + 0.1 * sin(31 * a + 17 * b + phase);
  }
}
