/** One flying blade on screen: steel that turns without ever flipping, parts that float beside it, and light in the colour of its tier. */
import { Color, MathUtils, Mesh, MeshDepthMaterial, Quaternion, Vector2, Vector3, type BufferGeometry, type IUniform, type MeshStandardMaterial, type Texture } from 'three';
import { MAX_TIER, TIER_SCALE } from '../../game/config';
import type { BladeArchetype, BladePhase, BladeState, BladeTier } from '../../game/types';
import { LAYER_REFLECT, type AssetLibrary } from '../contracts';
import type { Environment } from '../environment';
import { FAMILY_COLORS, formOf, GOLD, TIER_GLOW, sizeOf } from '../palette';
import type { Shown } from '../stage';
import { fxOf, type FxUniforms } from '../stylized';
import { flatParts, floating, habitsOf, Pieces, type Habit, type Places } from './living';
import { addAfter, extendShader } from './patch';
import { riseWhenBurning } from './rise';
import { RONIN_ORDER } from './shade';
import { hemsOf, Silk, type Hem, type Silks } from './silks';
import { STORM_GLSL, STRIKES } from './storm';
import { SwordLight } from './swordLight';
import { turnBetween } from './turns';
import { weld, weldedMaterial, type Metals, type Part, type Rims } from './weld';

const ARCHETYPES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
/** The cleft of a blade that has none. */
const WHOLE = [0, 0, 1];

/** One shape a blade can have. */
interface Form {
  steel: BufferGeometry;
  /** A band of light round every part of it. */
  light: BufferGeometry;
  habits: readonly Habit[];
  hems: readonly Hem[];
  /** Where a bolt has split it, see storm.ts. */
  cleft: Vector3;
}

/** The three shapes of every archetype, and the one picture they are painted with. */
export class Forms {
  readonly of = {} as Record<BladeArchetype, readonly Form[]>;
  readonly picture: Texture;

  constructor(assets: AssetLibrary) {
    let picture: Texture | null = null;
    for (const archetype of ARCHETYPES) {
      this.of[archetype] = [1, 2, 3].map((n) => {
        const name = `blade_${archetype}_${n}`;
        const { geometry: steel, picture: paint } = weld(assets.parts('blades', name) as Part[], BLADE_RIMS, undefined, BLADE_METALS);
        steel.computeBoundingBox();
        picture = paint;
        const light = flatParts(assets.parts('blades', `light_${archetype}_${n}`)[0].geometry);
        const { cleft = WHOLE, pieces, silks } = assets.node('blades', name).userData as { cleft?: number[]; pieces?: number[]; silks?: number[] };
        return { steel, light, habits: habitsOf(pieces), hems: hemsOf(silks), cleft: new Vector3().fromArray(cleft) };
      });
    }
    if (!picture) throw new Error('The blades have no picture');
    this.picture = picture;
  }

  dispose(): void {
    for (const shapes of Object.values(this.of)) {
      for (const { light, steel } of shapes) {
        light.dispose();
        steel.dispose();
      }
    }
  }
}

/**
 * How a blade carries itself in each phase: how much brighter than at rest its
 * inlays are and how strongly their light washes over the steel, how high the
 * flame along its outline burns, how far its parts spread, and how fast they whirl.
 */
const MOOD: Record<BladePhase, { glow: number; aura: number; flame: number; open: number; whirl: number }> = {
  // At rest there is only metal, with the light inside it, and all parts are folded.
  orbit: { glow: 1, aura: 0, flame: 0, open: 0, whirl: 0 },
  wheel: { glow: 1.7, aura: 0.4, flame: 0.75, open: 0.25, whirl: 1 },
  aim: { glow: 1.6, aura: 0.3, flame: 0.55, open: 1.35, whirl: 0.3 },
  flight: { glow: 2, aura: 0.6, flame: 1, open: 0, whirl: 1 },
  hold: { glow: 1.25, aura: 0.1, flame: 0.2, open: 1, whirl: 0.1 },
  recall: { glow: 1.8, aura: 0.45, flame: 0.8, open: 0.6, whirl: 0.8 },
  ride: { glow: 1.7, aura: 0.35, flame: 0.7, open: 0.2, whirl: 0.4 },
  dart: { glow: 2.1, aura: 0.7, flame: 1, open: 0, whirl: 1 },
  // It struggles in the silk: dimmed, and half open.
  snared: { glow: 0.8, aura: 0.1, flame: 0, open: 0.5, whirl: 0.2 },
};
/** What is added to a blade at his side that undoes the enemy he has locked on to: it flares up when it scents it, and then smoulders. Of the flame hardly an ember is left. */
const CALLED = { glow: 0.9, aura: 0.5, flame: 0.9, open: 0.6, smoulder: 0.62, ember: 0.16 };
/** What a blade that has awakened has more than others, whatever it does. */
const AWAKE = { glow: 0.2, aura: 0.1, flame: 0.32 };
/** Per second: how quickly it answers, and how quickly the flare dies down. */
const ANSWER = 9;
const CALM = 2.2;

/** How far apart the parts of a new blade are at first, and how far a merge throws them. */
const SCATTERED = 3.2;
const TORN = 2;
/** Most ribbons on one blade. */
const RIBBONS = 3;
/** Speed in metres per second at which the air pulls the ribbons away from whoever carries the fan. */
const LEE = 0.9;

/** Seconds a new blade takes to form, and one that is no longer needed to fade. */
const FORMING = 0.55;
const FADING = 0.3;
/** How brightly the steel itself shines at the moment of a merge. */
const HEAT = 2.4;
/** How quickly a blade in the fan rolls into place, per second, and the most it rolls in radians per second. */
const SETTLE = 7;
const ROLL = 6;
/** How much a blade in the fan minds the camera. When he stands side-on, only this keeps the fan from thinning to lines. */
const SHOW = 0.45;
/** The same for one that turns its flat side up for him, and how quickly it grows as he steps on to it. */
const LEVELS = 26;
const GROWS = 20;
/** Blades that lean less than this to one side have no outer edge. */
const LEANING = 0.1;

const NONE = new Color(0, 0, 0);
/** Silver is so much paler than the other lights that little of it does. */
const PALE = 0.5;

const along = new Vector3();
const edge = new Vector3();
const wanted = new Vector3();
const ahead = new Vector3();
const view = new Vector3();
const arc = new Quaternion();
const back = new Quaternion();
const speed = new Vector3();
const knot = new Vector3();
const air = new Vector3();

/** The thinnest the picture gets: that is where it shines the most. See scripts/blender/lib/forge.py. */
const THINNEST = 0.06;

/**
 * What polished metal mirrors: a night sky with one bright gap between the clouds, low over the water, a thin one overhead, and the shimmer of the pond below.
 * The surroundings themselves are far too even to flash. `e` is how high it looks, `soft` how blurred it is.
 */
const NIGHT = /* glsl */ `
uniform vec3 uHeat;
uniform vec3 uGold;
uniform float uGleam;
uniform float uClock;
uniform float uThin;
varying vec3 vSpine;
varying vec2 vPlace;
float night(float e, float soft) {
  float low = smoothstep(0.05 - soft, 0.05 + soft, e) * (1.0 - smoothstep(0.24 - soft, 0.24 + soft * 1.5, e));
  float high = smoothstep(0.60 - soft, 0.60 + soft, e) * (1.0 - smoothstep(0.68 - soft, 0.68 + soft, e));
  float pond = smoothstep(-0.30 + soft, -0.36 - soft, e) * (1.0 - smoothstep(-0.52 + soft, -0.60 - soft, e));
  return low + 0.4 * high + 0.35 * pond + 0.05 + 0.10 * saturate(e);
}`;

/** Clean steel has no colour of its own, and bronze and iron are dark where nobody polishes them. */
const METAL = /* glsl */ `
float clean = smoothstep(0.9, 1.0, vSurface.y);
if (metalnessFactor > 0.0) diffuseColor.rgb = mix(pow(diffuseColor.rgb, vec3(1.45)), vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(0.90, 0.97, 1.06), clean);`;

/**
 * Lets the inlays burn, the steel mirror a sky of its own, a gleam run over it now and then, and the whole
 * blade shine like iron from the forge, in the colour given. `gleam` is where on
 * the way from grip to point the gleam is, `clock` the age of the blade, `thin` the share of it one can see through.
 */
const forge = (material: MeshStandardMaterial, { cleft, clock, gleam, gold, heat, strikes, thin }: Embers) =>
  extendShader(material, 'forge', (shader) => {
    Object.assign(shader.uniforms, { uHeat: heat, uGold: gold, uGleam: gleam, uClock: clock, uThin: thin, uCleft: cleft, uStrikes: strikes });
    addAfter(shader, 'vertexShader', '#include <common>', 'varying vec3 vSpine;\nvarying vec2 vPlace;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vSpine = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));\nvPlace = position.xy;');
    addAfter(shader, 'fragmentShader', '#include <common>', `${NIGHT}${STORM_GLSL}`);
    addAfter(shader, 'fragmentShader', '#include <metalnessmap_fragment>', METAL);
    // A veil of single points: whatever is behind shows through, and nothing has to be sorted.
    addAfter(shader, 'fragmentShader', '#include <clipping_planes_fragment>', 'if (uThin > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uThin) discard;');
    addAfter(
      shader,
      'fragmentShader',
      '#include <lights_fragment_end>',
      /* glsl */ `{
        float shine = saturate((1.0 - sampledDiffuseColor.a) / ${(1 - THINNEST).toFixed(2)});
        float up = 1.0 - vStLevel;
        // Waves of light climb towards the point; the middle of a line is hotter than its borders.
        float wave = 0.74 + 0.26 * sin(up * 21.0 - uClock * 4.2);
        float peak = max(emissive.r, max(emissive.g, emissive.b));
        totalEmissiveRadiance += mix(emissive, vec3(peak), 0.45 * shine * shine * wave) * (shine * wave * 0.62);
        float band = up + (vStWorld.x + vStWorld.z) * 0.12 - uGleam;
        totalEmissiveRadiance += (diffuseColor.rgb * 1.5 + uGold * 0.35) * (exp(-band * band * 420.0) * (1.0 - shine));
        // Blades are hollow ground, so the gap in the sky runs along them when they turn, instead of lighting all of one at once.
        vec3 spine = normalize(vSpine);
        vec3 hollow = normalize(stNormal + spine * ((up - 0.5) * 0.55));
        vec3 mirrored = reflect(normalize(vStWorld - cameraPosition), hollow);
        float seen = night(dot(mirrored, normalize(vec3(0.0, 1.0, 0.0) + spine * 0.7)), 0.02 + 0.45 * roughnessFactor * roughnessFactor);
        float dull = 1.0 - shine;
        reflectedLight.indirectSpecular *= 1.0 - 0.6 * clean;
        reflectedLight.directSpecular += diffuseColor.rgb * (seen * metalnessFactor * 2.1 * dull);
        // The middle of the flash is brighter than anything that is merely lit.
        totalEmissiveRadiance += diffuseColor.rgb * (clean * dull * 0.9 * smoothstep(0.75, 1.1, seen));
        totalEmissiveRadiance += uHeat * (0.4 + 0.6 * pow2(dot(normal, normalize(vViewPosition))));
        float pixel = fwidth(vPlace.x);
        if (abs(vSurface.w - 0.5) < 0.25) totalEmissiveRadiance += lightning(vPlace, pixel, emissive);
      }`,
    );
  });

/** What moves in the material of a forged blade, see `forge` and `riseWhenBurning`. */
export interface Embers {
  span: IUniform<Vector2>;
  heat: IUniform<Color>;
  /** The colour of the gleam, or black for that of the metal. */
  gold: IUniform<Color>;
  gleam: IUniform<number>;
  clock: IUniform<number>;
  thin: IUniform<number>;
  /** Of the lightning, see storm.ts. */
  cleft: IUniform<Vector3>;
  strikes: IUniform<number>;
}

export const embers = (): Embers => ({
  span: { value: new Vector2() }, heat: { value: new Color() }, gold: { value: new Color(0, 0, 0) }, gleam: { value: -1 }, clock: { value: 0 }, thin: { value: 0 },
  cleft: { value: new Vector3().fromArray(WHOLE) }, strikes: { value: 0.99 },
});

/** Painted steel whose parts float, whose inlays burn, and which comes and goes from one end to the other. */
export const forgedMaterial = (env: Environment, picture: Texture | null, places: Places, embers: Embers): MeshStandardMaterial =>
  floating(forge(riseWhenBurning(weldedMaterial(env, { picture, thin: false }), embers.span), embers), places);

export const BLADE_RIMS: Rims = { default: 0.45, M_Silver: 0.75, M_Cloth: 0.2 };
/** Steel is a mirror, bronze and iron are polished where hands and years have been at them. */
export const BLADE_METALS: Metals = {
  M_Silver: { roughness: 0.2, metalness: 1 },
  M_Bronze: { roughness: 0.4, metalness: 0.7 },
  M_Iron: { roughness: 0.42, metalness: 0.7 },
};

/** Seconds between two gleams, and how long one takes to run from grip to point. */
export const GLEAM = { every: 5.5, takes: 0.9 };

export class BladeView {
  /** The blade shown, or 0. */
  id = 0;
  seen = 0;
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly fx: FxUniforms;
  private readonly pieces = new Pieces();
  private readonly flame: SwordLight;
  private readonly shadow: MeshDepthMaterial;
  private readonly ribbons: readonly Silk[];
  /** Blades form from the grip to the tip and fade the other way round, but for those that come out of a merge. */
  private readonly embers = embers();
  private readonly direction = new Vector3(0, 1, 0);
  private readonly last = new Vector3();
  private form: Form;
  private roll = 0;
  private static readonly dyes = [new Color('#71dec6'), new Color('#fff4d0'), new Color('#ffa743')];
  private family: BladeState['archetype'] = 'slash';
  private tier: BladeTier = 1;
  private color = FAMILY_COLORS.slash;
  private age = 0;
  private size = 1;
  /** How much larger it is shown than it is, see stage.ts. */
  private shown = 1;
  private glow = 1;
  private aura = 0;
  private burning = 0;
  private leaving = 0;
  /** How strongly it answers to the enemy, 0 to 1, and what is left of the flare. */
  private answer = 0;
  private flare = 0;
  private wasCalled = false;
  /** It is coming out of the ink of a merge, point first. */
  private emerges = false;

  /** `tint` replaces the colour of the tier, for blades that are not the ronin's. */
  constructor(
    private readonly env: Environment,
    private readonly forms: Forms,
    seed: number,
    private readonly tint: Color | null = null,
  ) {
    const { places } = this.pieces;
    this.form = forms.of.slash[0];
    const material = forgedMaterial(env, forms.picture, places, this.embers);
    this.fx = fxOf(material);
    this.mesh = new Mesh(this.form.steel, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.shadow = floating(new MeshDepthMaterial(), places, false);
    this.mesh.customDepthMaterial = this.shadow;
    this.mesh.layers.enable(LAYER_REFLECT);
    this.mesh.renderOrder = RONIN_ORDER;
    this.flame = new SwordLight(env, places);
    this.mesh.add(this.flame.mesh);
    this.ribbons = Array.from({ length: RIBBONS }, (_, i) => new Silk((seed * 0.381966 + i * 0.27) % 1));
    this.embers.clock.value = seed * 1.7;
  }

  get busy(): boolean {
    return this.id !== 0 || this.leaving > 0;
  }

  /** Shows any shape at a size nobody can see, so that everything it needs is uploaded. */
  rehearse(n: number): void {
    this.put(this.forms.of[ARCHETYPES[n % 3]][Math.floor(n / 3) % 3]);
    this.flame.burn(FAMILY_COLORS.slash, 1, 0, 0);
    this.mesh.scale.setScalar(1e-4);
  }

  take(blade: BladeState, { at, direction, size }: Shown): void {
    this.id = blade.id;
    this.size = TIER_SCALE[blade.tier];
    this.shown = size;
    this.age = 0;
    this.leaving = 0;
    this.answer = this.flare = 0;
    this.wasCalled = this.emerges = false;
    this.roll = blade.proll;
    const mood = MOOD[blade.phase];
    this.glow = mood.glow;
    this.aura = mood.aura;
    this.burning = mood.flame;
    this.direction.copy(direction);
    this.mesh.quaternion.setFromUnitVectors(along.set(0, 1, 0), this.direction);
    this.last.copy(at);
    this.pieces.scatter(SCATTERED);
    this.wear(blade);
    this.mesh.position.copy(this.last);
    this.ribbons.forEach((silk, i) => {
      const hem = this.form.hems[i];
      if (hem) silk.hang(hem, this.last);
    });
  }

  /**
   * `shown` is where the stage wants it, `facing` the heading of the fan, `eye` where the camera is, and `veil` how much of it is hidden, 0 to 1.
   * `called`: it undoes the enemy in sight. `bank`: how far whoever rides it leans to the left, in radians.
   */
  follow(blade: BladeState, shown: Shown, dt: number, alpha: number, facing: number, eye: Vector3, veil: number, called: boolean, bank = 0): void {
    const { last, mesh, direction } = this;
    this.age += dt;
    if (blade.tier !== this.tier) {
      this.age = 0;
      this.emerges = true;
      this.wear(blade);
    } else if (this.emerges && this.age >= FORMING) {
      this.emerges = false;
      this.put(this.form);
    }
    mesh.position.copy(shown.at);
    direction.copy(shown.direction);
    this.shown = shown.size;
    this.embers.thin.value = shown.thin;
    const roll = MathUtils.lerp(blade.proll, blade.roll, alpha);
    this.turn(roll - this.roll);
    this.roll = roll;
    if (blade.phase === 'orbit') this.settle(roll, dt, facing, eye);
    else if (blade.phase === 'ride') this.level(bank, dt);

    // A merge happens inside a flare: the blade turns to light, swells, and cools down in its new shape, which comes out of the ink point first.
    const evolving = blade.evolveLeft;
    this.size += (sizeOf(blade) - this.size) * (1 - Math.exp(-(blade.phase === 'ride' ? GROWS : 9) * dt));
    mesh.scale.setScalar(this.size * this.shown * (1 + 0.3 * Math.sin(Math.PI * MathUtils.smoothstep(evolving, 0.35, 1))));

    const mood = MOOD[blade.phase];
    speed.subVectors(mesh.position, last).divideScalar(Math.max(dt, 1e-3)).applyQuaternion(back.copy(mesh.quaternion).invert());
    last.copy(mesh.position);
    const answering = called && blade.phase === 'orbit';
    if (answering && !this.wasCalled) this.flare = 1;
    this.wasCalled = answering;
    this.answer += ((answering ? 1 : 0) - this.answer) * (1 - Math.exp(-ANSWER * dt));
    this.flare *= Math.exp(-CALM * dt);
    const eager = this.answer * (CALLED.smoulder + (1 - CALLED.smoulder) * this.flare);
    this.pieces.update(dt, mood.open + TORN * evolving + CALLED.open * eager, mood.whirl, speed);

    const ease = 1 - Math.exp(-14 * dt);
    this.glow += (mood.glow - this.glow) * ease;
    this.aura += (mood.aura - this.aura) * ease;
    this.burning += (mood.flame - this.burning) * ease;
    this.shimmer(dt);
    const forming = 1 - MathUtils.smoothstep(this.age, 0, FORMING);
    // Dissolving is only drawn, so a shadow has to go by itself.
    mesh.castShadow = veil < 0.55;
    // It breathes, so that it seems alive next to the others.
    const awake = this.tier === MAX_TIER ? 0.75 + 0.25 * Math.sin(this.embers.clock.value * 2.1) : 0;
    this.light(
      this.glow * (1 + 1.6 * evolving * evolving) + forming + CALLED.glow * eager + AWAKE.glow * awake,
      this.aura + 1.3 * evolving + CALLED.aura * eager + AWAKE.aura * awake,
      Math.max(forming, veil),
      HEAT * MathUtils.smoothstep(evolving, 0.45, 1),
      this.burning + evolving + CALLED.flame * this.answer * (CALLED.ember + (1 - CALLED.ember) * this.flare) + (blade.phase === 'orbit' ? 0 : AWAKE.flame * awake),
    );
  }

  /** Lets its ribbons blow in the wind. Off the ronin's back they are kept by the lee behind him. */
  trail(silks: Silks, dt: number, facing: number, wind: Vector3, veil: number): void {
    const { mesh, ribbons } = this;
    const here = (1 - veil) * (this.id ? MathUtils.smoothstep(this.age, 0.1, 0.7) : this.leaving / FADING);
    air.copy(wind);
    air.x -= Math.sin(facing) * LEE;
    air.z -= Math.cos(facing) * LEE;
    const hits = this.env.silkHits?.[this.family] ?? 0;
    const dye = hits >= 50 ? BladeView.dyes[hits >= 1000 ? 2 : hits >= 250 ? 1 : 0] : null;
    for (let i = 0; i < ribbons.length; i++) {
      const hem = this.form.hems[i];
      if (!hem) break;
      const silk = ribbons[i];
      knot.copy(hem.at).multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position);
      if (!silk.hem) silk.hang(hem, knot);
      silk.hem = hem;
      silk.update(dt, knot, air);
      silks.draw(silk, this.tint ?? dye ?? (this.tier === MAX_TIER ? GOLD : this.color), mesh.scale.x, here);
    }
  }

  /** The blade is gone from the simulation: at once if another took it in, else by fading where it was. */
  release(consumed: boolean): void {
    this.id = 0;
    this.leaving = consumed ? 0 : FADING;
  }

  fade(dt: number): void {
    this.leaving = Math.max(0, this.leaving - dt);
    this.light(this.glow, this.aura, 1 - this.leaving / FADING, 0, this.burning);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
    this.shadow.dispose();
    this.flame.dispose();
  }

  /** Puts on the shape that belongs to the blade's tier. */
  private wear({ archetype, tier }: BladeState): void {
    this.family = archetype;
    this.tier = tier;
    this.color = this.tint ?? FAMILY_COLORS[archetype];
    this.embers.gold.value.copy(tier === MAX_TIER && !this.tint ? GOLD : NONE);
    this.put(this.forms.of[archetype][formOf(tier)]);
  }

  private put(form: Form): void {
    const { min, max } = form.steel.boundingBox!;
    if (form !== this.form) for (const silk of this.ribbons) silk.hem = null;
    this.form = form;
    this.mesh.geometry = form.steel;
    this.flame.mesh.geometry = form.light;
    this.pieces.wear(form.habits);
    if (this.emerges) this.embers.span.value.set(min.y, max.y - min.y);
    else this.embers.span.value.set(max.y, min.y - max.y);
    this.embers.cleft.value.copy(form.cleft);
  }

  private shimmer(dt: number): void {
    const { clock, gleam, strikes } = this.embers;
    clock.value += dt;
    // For eyes that bear no flicker it keeps one shape.
    strikes.value = (strikes.value + dt * this.env.glareScale * (STRIKES.rest + STRIKES.flight * Math.min(1, this.burning))) % STRIKES.around;
    gleam.value = -0.25 + (1.5 * (clock.value % GLEAM.every)) / GLEAM.takes;
  }

  /** Carries the last orientation over to the new direction by the shortest arc, then adds what the blade has rolled. */
  private turn(rolled: number): void {
    const { quaternion } = this.mesh;
    along.set(0, 1, 0).applyQuaternion(quaternion);
    quaternion.premultiply(arc.setFromUnitVectors(along, this.direction)).premultiply(arc.setFromAxisAngle(this.direction, rolled)).normalize();
  }

  /**
   * In the fan the edges point outwards and the flat sides look where he looks,
   * so the whole silhouette shows. The two flat sides are alike: what counts is
   * how far he faces along the line of sight, not which way.
   */
  private settle(sway: number, dt: number, facing: number, eye: Vector3): void {
    const { direction } = this;
    const { quaternion, position } = this.mesh;
    ahead.set(Math.sin(facing), 0, Math.cos(facing));
    view.subVectors(eye, position).normalize();
    wanted.crossVectors(direction, view.multiplyScalar(SHOW).addScaledVector(ahead, ahead.dot(view) / SHOW)).normalize();
    edge.set(1, 0, 0).applyQuaternion(quaternion);
    // Both measured to his left.
    const lean = direction.x * ahead.z - direction.z * ahead.x;
    const outer = (wanted.x * ahead.z - wanted.z * ahead.x) * Math.sign(lean);
    if (Math.abs(lean) > LEANING && Math.abs(outer) > LEANING ? outer < 0 : wanted.dot(edge) < 0) wanted.negate();
    const off = Math.atan2(along.crossVectors(edge, wanted).dot(direction), edge.dot(wanted));
    const roll = turnBetween(0, off + turnBetween(0, sway)) * (1 - Math.exp(-SETTLE * dt));
    quaternion.premultiply(arc.setFromAxisAngle(direction, MathUtils.clamp(roll, -ROLL * dt, ROLL * dt))).normalize();
  }

  /** Under his feet the flat of the blade carries him, and tilts with him. */
  private level(bank: number, dt: number): void {
    const { direction } = this;
    const { quaternion } = this.mesh;
    // To his left when it lies level.
    wanted.set(direction.z, 0, -direction.x).normalize().applyQuaternion(arc.setFromAxisAngle(direction, -bank));
    edge.set(1, 0, 0).applyQuaternion(quaternion);
    if (wanted.dot(edge) < 0) wanted.negate();
    const off = Math.atan2(along.crossVectors(edge, wanted).dot(direction), edge.dot(wanted));
    quaternion.premultiply(arc.setFromAxisAngle(direction, off * (1 - Math.exp(-LEVELS * dt)))).normalize();
  }

  private light(glow: number, aura: number, dissolve: number, heat: number, flame: number): void {
    const { fx, tier } = this;
    const { material } = this.mesh;
    const { color } = this;
    material.emissive.copy(color);
    material.emissiveIntensity = TIER_GLOW[tier] * glow * (color === FAMILY_COLORS.slash ? PALE : 1);
    fx.dissolve.value = dissolve;
    this.embers.heat.value.copy(color).multiplyScalar(heat);
    fx.aura.value.copy(color).multiplyScalar(aura);
    fx.edge.value.copy(color).multiplyScalar(4);
    this.flame.burn(color, (0.3 * Math.min(1, flame * 4) + flame * (0.75 + TIER_GLOW[tier] * 0.13)) * (1 - dissolve) ** 2, Math.min(1, flame), this.embers.clock.value);
  }
}
