import { SOLID } from '../ui/panels';
import { gateIsOpen } from '../ui/worldTower';
import { linesNow, nameOf, opening, placeIn, wordsNow } from '../ui/words';
import * as T from 'three';
import { heritage } from '../world/heritage';
import { enabled } from '../world/journey';
import { underWater } from '../world/relics';
import { ringCenter, ringRadius } from '../world/versus';
import { lampReach } from '../world/hunts';
import type { BiomeId } from '../game/types';
import { court, rooted, type Dungeon } from '../world/runs';
import { WorldCompanions } from './worldCompanions';
import { WorldActor, WorldCast } from './worldActor';
import { callingIn, figureOf, isFigure, learnsLate, STAND_IN, type Figure } from './figures';
import { freeStepsOf, Governor, pressure, settingsFor, stepsOf } from './quality';
import { FieldShadows, labelScale, plainAnimal, shadowsAt } from './worldQuality';
import { Marks } from './worldFinery';
import { bodyIn, pureWorn } from '../world/looks';
import { PostPipeline } from './post';
import { GpuMemory } from './gpuMemory';
import { shadowTarget } from './targets';
import { PassMeter } from './meter';
import type { PondContext } from './world/water';
import { createWeatherLayer } from './world/weather';
import { LocalMotion } from '../world/prediction';
import { equippedArt } from '../world/arts';
import { moves } from '../world/callings';
import { HZ } from '../world/protocol';
import { arenaShots, colossus, frameBoth, MAZE_SHARE } from './camera';
import type { Shot } from './shot';
import { stepBack } from './recoil';
import { Haze } from './haze';
import { WorldRift } from './worldRift';
import type { KeptShadow } from './keptShadow';
import { seasonAt } from './season';
import { HAZE_DISTANCE } from './world/lights';
import type { Settings } from '../engine/settings';
import { flags } from '../flags';
import { aimedFrom } from '../world/hub';
import { isLord } from '../world/lords';
import { signs } from '../world/signs';
import { Warnings, bearing } from '../world/warnings';
import { setWarning, SOUL_COLOR, HOSTILE_COLOR } from './palette';
import { fallen, fallTime } from '../world/reactions';
import { kick, shareOf, SkillLead, SwingLead, tremble } from '../world/hand';
import { tables } from '../world/crafts/craft';
import { skills as fists } from '../world/crafts/fist';
import { isWay } from '../world/crafts/sword';
import { say } from '../world/say';
import { jolt, thud, type Marks as MoveMarks } from '../world/moves';
import { answerText, flashColor, healthDrain } from './worldFeedback';
import { WorldBlades } from './worldBlades';
import { WorldEffects } from './worldEffects';
import { Falls, WorldFeel } from './worldFeel';
import { formOf, withCuts } from '../world/feel';
import { Run } from './worldFists';
import { Lens } from './worldLens';
import { WorldLords } from './worldLords';
import { WorldThreats } from './worldThreats';
import { Thrown } from './worldThrown';
import { Turns } from './worldTurns';
import type { WorldLink } from '../net/world';
import { boons, trigger } from '../world/huntingGrounds';
import { current, patterns, type Family, type Hero } from '../world/build';
import { crestHue, strokes } from '../world/merits';
import type { Effect, Frame, Pose, TreeState } from '../world/protocol';
import { apart } from '../world/stage';
import {
  distance,
  fallHalfWidth,
  fallLength,
  camps,
  marks,
  offset,
  origin,
  places,
  safe,
  toward,
  towerDoor,
  trees,
  underBamboo,
  type Point,
} from '../world/shore';
import type { LoadedAssets } from './assets';
import { modelsOf } from './late';
import type { AssetName } from './contracts';
import { Glide } from './glide';
import { AIR, ArenaStage, ENDED, type Place } from './arena/stage';
import { radial, Shore } from './shore';

type Avatar = {
  root: T.Group;
  actor: WorldActor;
  shadow: T.Mesh;
  companions?: WorldCompanions;
  /** Without the small parts of his animal. */
  plain?: boolean;
  /** Takes somebody else evenly to where he was seen last. */
  glide?: Glide;
  /** Not drawn yet since he came into sight. */
  fresh: boolean;
  /** How far his last dash has come, if he goes on bare feet. */
  run?: Run;
  target: Pose;
  departed?: { pose: Pose; since: number; tick: number };
};
const isSword = (model: string) => isFigure(model) && callingIn(model) === 'sword';
/** Milliseconds that the model of a calling is kept after the last of them has gone. */
const LINGER = 60_000;
/** Metres that whoever is struck may be from where the region says so. */
const NEXT_TO = 0.9;
/** The season behind each door. */
const halls: Record<Dungeon, BiomeId> = { kiln: 'autumn', palace: 'winter', dragon: 'summer', giant: 'winter', fox: 'spring' };
const stageShot = { distance: 8.4, pitch: 0.17, lift: 1.05, fov: 32 };
const ink = '#e9e6df',
  silk = '#dddcd5',
  jade = '#8dd7cb',
  red = '#ff7258',
  tau = Math.PI * 2;
const style: Record<string, string> = {
  dye: '#ffb656',
  ink: '#8cd8ff',
  seal: '#ffa6bb',
  'master-slash': '#fbdaea',
  'master-pierce': '#cee5ff',
  'master-crush': '#ffce80',
  ...Object.fromEntries(strokes.map(([color], i) => ['stroke-' + i, color])),
  ...Object.fromEntries(Object.entries(crestHue).map(([family, color]) => ['crest-' + family, color])),
};
// One dot for every point of the family's sign: a crescent, a bolt and a square block.
const crestDots: Record<string, number> = { 'crest-slash': 2, 'crest-pierce': 3, 'crest-crush': 4 };
export class WorldView {
  readonly hand = new SwingLead();
  readonly skills = new SkillLead();
  private readonly feel?: WorldFeel;
  /** The swords that are on their way in a match. */
  private readonly thrown = new Thrown({
    throws: (e, seconds) => {
      this.effects.throws(e, seconds + this.passed, this.allies(this.shown));
      this.hears(e, this.shown!);
    },
    fails: (e) => this.effects.drops(e),
  });
  private readonly turns = new Turns();
  private readonly falls = new Falls();
  /** What his own page shows ahead of the region is heard at once too. */
  onLead?: (e: Effect, self: Point, winter: boolean) => void;
  /** When the view was last shaken, how, and which way. */
  private impact = -Infinity;
  private shake: NonNullable<MoveMarks['shake']> = { at: 0, ...jolt };
  private direction = 0;
  /** How much further back it stands, for something that takes more room. */
  private room = 0;
  /** The seconds of the picture that is being drawn, and what the region said last. */
  private passed = 0;
  private shown?: Frame;
  /** All who are there, and the two blades that fly around the player, for the effects. */
  private about: Pose[] = [];
  private paired: Family[] = [];
  /** Who the player is, and the two systems he fights with. */
  private mine = '';
  private fightsWith: readonly Family[] = [];
  private canvas = new T.WebGLRenderer({ antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  private scene = new T.Scene();
  private readonly cast: WorldCast;
  private readonly governor: Governor;
  private readonly pipeline: PostPipeline;
  /** What his own great skills do to the whole picture. */
  private readonly lens = new Lens();
  readonly memory = new GpuMemory(this.canvas.getContext() as WebGL2RenderingContext);
  private readonly meter = new PassMeter(this.canvas);
  private readonly context: PondContext;
  private readonly skyLight = new T.HemisphereLight();
  /** The air of the season, for the scenery that has one. */
  private readonly haze?: Haze;
  /** The shadow of that scenery. */
  private readonly kept?: KeptShadow;
  private lastHp = 0;
  private readonly effects: WorldEffects;
  readonly blades: WorldBlades;
  private readonly weather: ReturnType<typeof createWeatherLayer>;
  private threats = new WorldThreats(this.scene);
  readonly lords: WorldLords;
  private readonly marks = new Marks(this.scene);
  private readonly rift: WorldRift;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** The hero whose pieces were last looked at for the stroke of ink. */
  private judged?: WorldLink['hero'];
  private pure = false;
  private readonly shot = { ...arenaShots.play };
  /** Where between him and the giant the camera looks, and from how far. */
  private readonly fit = { share: 0, distance: 0 };
  private readonly look = new T.Vector3();
  private camera = new T.PerspectiveCamera(40, 1, 0.1, 90);
  private hud = document.createElement('canvas');
  private g = this.hud.getContext('2d')!;
  private map?: Place;
  private actors = new Map<string, Avatar>();
  private glow = radial();
  private blob = new T.MeshBasicMaterial({
    map: this.glow,
    transparent: true,
    color: 0x070717,
    opacity: 0.95,
    depthWrite: false,
  });
  private readonly shadows = new FieldShadows(this.scene);
  private disk = new T.PlaneGeometry(1, 1);
  private marker = new T.Vector3();
  private eye = new T.Vector3(origin.x, 0, origin.z);
  private flashes: (Effect & { age: number; word: string })[] = [];
  private light = new T.DirectionalLight(0xffdcc3, 2.35);
  private stamp = 0;
  private cpuMs = 0;
  readonly motion = new LocalMotion();
  private readonly predicted = this.motion.position;
  private lastArea = '';
  private readonly closed = new AbortController();
  private foes: Pose[] = [];
  /** Whoever no tree may hide from him. It is filled anew in every frame. */
  private readonly faced: Pose[] = [];
  private readonly calledAt: Partial<Record<AssetName, number>> = {};
  /** When somebody was last about who is drawn with them. */
  private readonly metAt = new Map<Figure, number>();
  private readonly hands = [new T.Vector3(), new T.Vector3()] as const;
  private readonly tip = new T.Vector3();
  /** Where he looked at his last clean block. */
  private guarded = 0;
  private guards: DOMRect[] = [];
  readonly warnings = new Warnings();
  private occupied: DOMRect[] = [];
  private measured = 0;
  private w = 0;
  private h = 0;
  private constructor(
    private host: HTMLElement,
    private assets: LoadedAssets,
    private settings: Settings,
  ) {
    this.cast = new WorldCast(assets, this.scene, settings);
    this.canvas.info.autoReset = false;
    this.governor = new Governor(stepsOf(settings.quality), freeStepsOf(settings.quality));
    const quality = settingsFor(settings.quality, devicePixelRatio);
    this.pipeline = new PostPipeline(this.canvas, this.meter, quality);
    this.warn();
    this.context = {
      env: this.cast.env,
      scene: this.scene,
      assets,
      quality,
      camera: this.camera,
      renderer: this.canvas,
      meter: this.meter,
    };
    this.blades = new WorldBlades(this.context);
    this.weather = createWeatherLayer(this.context, this.predicted, true);
    this.effects = new WorldEffects(this.context, this.cast, this.blades);
    this.lords = new WorldLords(this.context, this.effects.kit, assets, this.closed.signal);
    this.rift = new WorldRift(this.scene, this.cast.env.uniforms.uNoise);
    this.effects.field = {
      where: (id) => this.actors.get(id || this.mine)?.root.position,
      face: (id) => this.actors.get(id || this.mine)?.actor.body.model.rotation.y,
      foes: () => this.about.filter((a) => a.hp > 0 && a.kind !== 'ronin'),
      hands: (id) => this.handsOf(id || this.mine),
      tip: (id) => this.actors.get(id || this.mine)?.actor.body.part('socket_blade_tip').getWorldPosition(this.tip),
      pair: () => this.paired,
      systems: () => this.fightsWith,
      shaken: (shake, face) => {
        this.impact = performance.now() / 1000;
        this.shake = shake;
        this.direction = face;
      },
      lit: (at, tint) => {
        let least = NEXT_TO,
          found: Avatar | undefined;
        for (const v of this.actors.values()) {
          const far = distance(v.target, at);
          if (far >= least || v.target.id === this.mine) continue;
          least = far;
          found = v;
        }
        // A rival wears light cloth, and has to be known by it while he is struck.
        found?.actor.struck(tint, found.target.kind === 'ronin' ? 0.45 : 1);
      },
      limb: () => this.actors.get(this.mine)?.actor.body,
      glows: (tint) => this.actors.get(this.mine)?.actor.struck(tint),
      hush: (deep) => (deep ? this.lens.hush(deep, this.effects.kit.now) : this.lens.lets(this.effects.kit.now)),
      gives: (kind, at, to, strength, back = 0) => this.lens.gives(kind, at, to, strength, back, this.effects.kit.now),
    };
    this.effects.layered = this.pipeline.slips = flags.layers;
    if (flags.feel)
      this.feel = new WorldFeel({
        trace: (e, whose) => this.effects.trace({ ...e, lands: e.lands! + this.passed }, this.predicted, whose, this.allies(this.shown)),
        fails: (whose) => this.effects.fails(whose),
        lands: (whose, seconds) => this.effects.lands(whose, seconds + this.passed),
        stops: (whose, seconds) => this.effects.stop(whose, this.passed, seconds),
        hear: (e) => this.hears(e, this.shown!),
        shake: (shake, face) => this.effects.field.shaken(shake, face),
      });
    this.host.append(this.canvas.domElement, this.hud);
    this.scene.background = this.cast.env.palette.skyMid;
    if (this.cast.env.season) this.haze = new Haze();
    this.scene.fog = this.haze ?? new T.FogExp2(0x9c8b96, 0.029);
    this.scene.add(this.skyLight, this.light, this.light.target);
    this.light.position.set(9, 18, -8);
    this.canvas.shadowMap.enabled = true;
    this.canvas.shadowMap.type = T.PCFShadowMap;
    this.kept = this.cast.env.kept;
    this.kept?.watch(this.canvas, this.scene);
    Object.assign(this.light.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 62 });
    this.light.shadow.camera.updateProjectionMatrix();
    this.light.shadow.normalBias = 0.028;
    this.resize();
    if (new URLSearchParams(location.search).has('automation'))
      Object.assign(window, { __HON_KIEM__: { world: this } });
  }
  private warn() {
    setWarning(this.settings.warning);
    this.pipeline.feedback.yellow = this.settings.warning === 'yellow';
  }
  /** Takes over what the player has just changed. Sound and keys belong to WorldApp. */
  set(settings: Settings) {
    const before = this.settings;
    this.settings = settings;
    this.warn();
    this.cast.set(settings);
    if ((['quality', 'adaptive', 'targetFps'] as const).every((k) => settings[k] === before[k])) return;
    this.governor.reset(stepsOf(settings.quality), freeStepsOf(settings.quality));
    this.resolution();
    void this.assets.setSmall(settings.quality === 'low').catch(() => {});
  }
  /** For the browser checks, see `Shore.seen`. */
  seen() {
    return this.map?.seen();
  }
  static async start(
    host: HTMLElement,
    assets: LoadedAssets,
    signal: AbortSignal,
    progress: (n: number) => void,
    settings: Settings,
  ) {
    try {
      const small = assets.setSmall(settings.quality === 'low');
      await assets.loadLate(signal, (f) => progress(f * 0.92), [...modelsOf(STAND_IN), 'gate', 'brute', 'ferry', 'warden', ...(flags.clips && learnsLate(STAND_IN) ? (['bearing'] as const) : [])]);
      await small;
      signal.throwIfAborted();
      return new WorldView(host, assets, settings);
    } catch (e) {
      assets.dispose();
      throw e;
    }
  }
  private inset = 0;
  /** A match is over, and its result is read beside whoever has fought it. */
  lingers = false;
  /** Keep the player in the middle of the uncovered scene without changing the field of view. */
  setSheetOffset(px: number) {
    if (this.inset === px) return;
    this.inset = px;
    this.measured = 0;
    this.frameCamera();
  }
  private resize() {
    this.measured = 0;
    this.w = this.host.clientWidth;
    this.h = this.host.clientHeight;
    this.frameCamera();
    this.canvas.setSize(this.w, this.h, false);
    this.resolution();
  }
  private frameCamera() {
    // Keep the feet and attack tells above the raised touch HUD on short phones.
    // Offset the frustum so projection, water reflections and labels still agree.
    const lift =
      this.w < this.h && matchMedia('(pointer: coarse)').matches ? T.MathUtils.clamp((742 - this.h) * 0.28, 0, 56) : 0;
    if ((lift || this.inset) && this.w > 0 && this.h > 0)
      this.camera.setViewOffset(this.w, this.h, this.inset, lift, this.w, this.h);
    else {
      this.camera.aspect = this.w / Math.max(this.h, 1);
      this.camera.clearViewOffset();
    }
  }
  watchContext(signal: AbortSignal, change: (lost: boolean) => void) {
    const surface = this.canvas.domElement;
    surface.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault();
        this.memory.onContextLost();
        change(true);
      },
      { signal },
    );
    surface.addEventListener(
      'webglcontextrestored',
      () => {
        this.meter.onContextRestored();
        this.kept?.watch(this.canvas, this.scene);
        this.map?.onContextRestored();
        this.canvas.info.autoReset = false;
        this.resize();
        change(false);
      },
      { signal },
    );
  }
  /** Another scene begins, also when it is the same place. */
  restart() {
    this.lastArea = '';
  }
  resume(link: WorldLink) {
    this.flashes.length = 0;
    this.effects.clear();
    this.blades.clearMotion();
    this.motion.reset();
    const self = link.actors.get(link.me);
    if (self && link.frame) {
      this.lastHp = self.hp;
      this.motion.receive(link.frame, self, (this.stamp = performance.now()));
    }
  }
  private resolution() {
    const quality = settingsFor(this.settings.quality, devicePixelRatio, this.governor.given),
      mirror = this.context.quality.reflection;
    this.context.quality = quality;
    const ratio = Math.min(devicePixelRatio, quality.maxDpr) * this.governor.scale;
    this.canvas.setPixelRatio(ratio);
    this.pipeline.setQuality(quality);
    this.pipeline.setSize(Math.max(1, Math.floor(this.w * ratio)), Math.max(1, Math.floor(this.h * ratio)));
    if (quality.reflection !== mirror) this.map?.setQuality(quality);
    const { shadow } = this.light,
      size = shadowsAt(quality, matchMedia('(pointer: coarse)').matches);
    // Three compiles again for another number of lights with a shadow, but not when the renderer turns them all off.
    this.light.castShadow = size > 0;
    if (size !== shadow.mapSize.x || !size) {
      shadow.map?.dispose();
      shadow.map = size ? shadowTarget(size) : null;
      if (size) shadow.mapSize.set(size, size);
    }
    // The map around the player shows all that he sees of it, so a second one is of use only where there is none.
    this.kept?.setLevel(quality.kept && !size ? quality.level : null);
    const scale = labelScale(devicePixelRatio, ratio);
    this.hud.width = this.w * scale;
    this.hud.height = this.h * scale;
    this.g.setTransform(scale, 0, 0, scale, 0, 0);
  }
  incoming(p: Point) {
    const e = this.warnings.live[0];
    if (!e) return;
    const [x,y] = this.project(e), [px,py] = this.project(p);
    return {
      direction: aimedFrom(x - px, y - py),
      said:
        e.kind === 'gate'
          ? say('field.dashSideways')
          : e.kind === 'wisp'
            ? say('field.wispShot')
            : say('field.dodgeNow'),
    };
  }
  private project(p: Point, y = 0) {
    this.marker.set(p.x, y, p.z).project(this.camera);
    return [((this.marker.x + 1) * this.w) / 2, ((1 - this.marker.y) * this.h) / 2];
  }
  /** Fetches the models of the callings that are about. One that failed is asked for again later. */
  private facing({ actors, frame, me }: WorldLink) {
    this.faced.length = 0;
    for (const a of actors.values())
      if (a.hp > 0 && a.id !== me && a.kind !== 'dummy' && (a.kind !== 'ronin' || frame?.duel?.opponents.includes(a.id))) this.faced.push(a);
    return this.faced;
  }
  private call(a: Pose, own: boolean) {
    if (a.kind !== 'ronin') return;
    const figure = figureOf(a.calling, bodyIn(a.look, a.calling));
    // He is seen from nearest and all the time. The pictures of everybody else are smaller.
    if (own) void this.assets.setOwn(figure).catch(() => {});
    if (figure === STAND_IN) return;
    this.metAt.set(figure, performance.now());
    this.fetch(figure);
  }
  private fetch(name: AssetName) {
    const now = performance.now();
    if (this.assets.has(name) || now - (this.calledAt[name] ?? -Infinity) < 15000) return;
    this.calledAt[name] = now;
    this.assets.loadLate(this.closed.signal, undefined, [name]).catch(() => {});
  }
  /** Lets go of the models of callings that nobody here has had for a while. Whoever comes with one is drawn as the swordsman
   * until it is back, as at the first time. */
  private letGo(now: number) {
    for (const [figure, met] of this.metAt) {
      if (now - met < LINGER || !this.assets.has(figure)) continue;
      if ([...this.actors.values()].some(({ actor }) => actor.model === figure)) continue;
      this.cast.forget(figure);
      this.assets.drop(figure);
      this.metAt.delete(figure);
      delete this.calledAt[figure];
    }
  }
  private handsOf(id: string) {
    const actor = this.actors.get(id)?.actor;
    if (!actor) return;
    for (const [i, side] of (['hand_L', 'hand_R'] as const).entries()) actor.body.part(side).getWorldPosition(this.hands[i]);
    return this.hands;
  }
  /** Tá Lực: where the third blow goes while the player may still turn it, see `turn` in the frame. */
  private waiting(link: WorldLink, frame: Frame, self: Pose, input: Point) {
    // Behind a ward his fists show what it has taken, and nothing else.
    const own = self.calling === 'fist' && frame.turn && !frame.craft?.ward && link.hero ? equippedArt(link.hero) : undefined;
    if (own?.art !== 'body' || !frame.turn) return;
    const hands = this.handsOf(link.me);
    if (!hands) return;
    const { alternate } = own,
      form = link.hero!.owned.includes('form'),
      { reach, thrust } = moves.fist;
    this.effects.stance({
      hands,
      at: this.predicted,
      face: !alternate && Math.hypot(input.x, input.z) > 0.1 ? Math.atan2(input.x, input.z) : this.guarded,
      locked: alternate,
      round: alternate && form,
      reach: (form && !alternate ? thrust : reach) - 0.45,
      left: Math.max(0, frame.turn / HZ - (performance.now() - this.stamp) / 1000),
    });
  }
  /** All who stand on the stage in one picture, near enough to see their hands and above the cards. */
  private present(link: WorldLink) {
    const xs = [...link.actors.values()].filter((a) => a.kind === 'ronin').map((a) => a.x),
      wide = Math.max(...xs) - Math.min(...xs) + apart,
      tan = Math.tan(T.MathUtils.degToRad(stageShot.fov / 2)),
      far = Math.max(stageShot.distance, wide / (2 * tan * Math.max(0.2, this.w / Math.max(1, this.h))));
    this.eye.set((Math.max(...xs) + Math.min(...xs)) / 2, 0, places.dummy.z);
    // What is below the middle belongs to the cards.
    Object.assign(this.shot, stageShot, { distance: far, lift: stageShot.lift - far * tan * 0.34 });
  }
  private make(a: Pose, own: boolean): Avatar {
    if (own) this.motion.turnsAtOnce = this.cast.footwork;
    const root = new T.Group();
    const actor = new WorldActor(this.cast, a, own);
    const shadow = new T.Mesh(this.disk, this.blob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(2.6, 1.9, 1);
    shadow.position.y = 0.07;
    root.add(actor.body.model, shadow);
    root.position.set(a.x, 0, a.z);
    this.scene.add(root);
    const v: Avatar = {
      root,
      actor,
      shadow,
      target: a,
      glide: this.cast.footwork && !own && a.kind === 'ronin' ? new Glide() : undefined,
      fresh: true,
    };
    this.actors.set(a.id, v);
    return v;
  }
  private remove(a: Avatar) {
    a.root.removeFromParent();
    a.companions?.dispose();
    a.actor.dispose();
  }
  /** What is seen of him. His own page knows from `craft` what his hand does while he has nothing else to do, and goes on moving
   * him by the pose he is really in. Of the others the region says so, see Interest. */
  private handed(a: Pose, { craft, duel, tick }: Frame): Pose {
    const hand = craft && (!duel || duel.strokes) && (a.anim === 'idle' || a.anim === 'run') && tables[a.calling ?? 'sword'].handOf(craft, tick);
    return hand ? { ...a, ...hand } : a;
  }
  private play(v: Avatar, a: Pose, dt: number, own: boolean, link: WorldLink, time: number, stick: Point) {
    const goal = own ? this.predicted : a;
    const root = v.root;
    // LocalMotion has already smoothed corrections to manual steps. A second interpolation
    // makes the feet follow the camera after the thumb has left the stick.
    const direct = (own && this.motion.steering) || distance({ x: root.position.x, z: root.position.z }, goal) > 2;
    const blend = direct ? 1 : (v.glide?.share(dt, this.stamp / 1000) ?? 1 - Math.exp(-dt * (own ? 38 : 14)));
    const dx = (goal.x - root.position.x) * blend,
      dz = (goal.z - root.position.z) * blend;
    root.position.x += dx;
    root.position.z += dz;
    const tick = (link.frame?.tick ?? 0) + Math.min(4, Math.max(0, (time - this.stamp / 1000) * HZ));
    v.companions?.reset(v.actor.body);
    v.actor.beside = !!v.companions?.mounted;
    let animals = link.frame?.animals?.find((row) => row[0] === a.id);
    // His own strike takes him off at once. The region says so a moment later.
    if (own && animals?.[1] && !this.motion.riding(link.frame!)) animals = [a.id, null, animals[2], 0, animals[4]];
    // Whoever throws a sword in a match lets go of it as it leaves, and not as it strikes.
    const shown = link.frame?.duel && !link.staged ? this.turns.shown(this.thrown.follow(a, link.me, link.frame, tick, this.about, (b) => this.stands(b, link.me)), tick) : a;
    v.actor.pose(
      own && link.frame ? this.handed(shown, link.frame) : shown,
      dt,
      tick,
      dx,
      dz,
      link.frame?.souls ?? 0,
      distance(a, this.predicted),
      {
        face: own && link.frame ? this.motion.facing(link.frame, a, stick) : a.face,
        goes: own && link.frame ? this.motion.goes(link.frame, stick) : undefined,
        preview: own && a !== v.target,
        riding: !!animals?.[1],
        ...(this.feel && link.frame && !link.staged && this.felt(this.feel, shown, own ? goal : root.position, tick, link, own && a !== v.target)),
        ...(flags.clips && a.kind === 'ronin' && { ...this.mood(a, link), stick: own ? Math.hypot(stick.x, stick.z) : undefined }),
      },
    );
    if (flags.layers) v.actor.outline(dt, a.warn > tick);
    if (a.anim === 'fall' && this.falls.touches(a, tick) && distance(a, this.predicted) < 19) {
      const remote = !own || undefined;
      this.effects.thud(root.position, !!this.map?.winter, remote && !link.frame?.duel ? 0.5 : 1);
      this.hears({ type: 'swing', x: a.x, z: a.z, heard: thud, remote }, link.frame!);
    }
    // Bare feet leave dust and wind behind them. The other two leave ghosts, see WorldActor.
    if (a.calling === 'fist') {
      const run = (v.run ??= new Run());
      // Others are drawn a little behind where they are, and some of the way is still to come when their pose is over.
      if (a.anim !== 'dash' && !(run.going && distance(goal, root.position) > 1)) run.rest();
      else if (distance(a, this.predicted) < 19)
        this.effects.dash(run, root.position, a.face, own ? {} : { remote: true, hostile: this.rival(link.frame, a) }, this.allies(link.frame));
    }
    if (own && link.frame?.craft && (!link.frame.duel || link.frame.duel.strokes) && !link.staged)
      for (const e of this.skills.draw(a, this.motion.lead, v.actor.progress)) this.leads(e, goal, link.frame);
    if (own && !this.feel && link.frame?.areaPreview && !link.frame.duel && !link.staged) {
      const stroke = this.hand.draw(a, goal, v.actor.progress, time * 1000, this.effects.field?.foes());
      if (stroke) this.leads(stroke, goal, link.frame);
    }
    if (animals && !v.companions) v.companions = new WorldCompanions(v.root, v.shadow);
    if (v.companions) {
      const away = own ? 0 : distance(a, this.predicted);
      // Whoever comes into sight on an animal did not get on just now.
      if (animals?.[1] && (v.fresh || away > 20)) v.companions.settle();
      v.plain = plainAnimal(away, !!v.plain, this.heavy || (link.frame?.animals?.length ?? 0) > 6);
    }
    v.fresh = false;
    const hoof = v.companions?.draw(v.actor.body, animals, dt, time, Math.hypot(dx, dz), {
      look: a.look,
      far: v.plain,
      warned: this.threats.covers(goal, 1.2),
    });
    if (hoof) this.effects.hoof(root.position, v.actor.body.model.rotation.y, hoof, !!this.map?.winter);
  }
  /** Where somebody is drawn. */
  private stands(a: Pose, me: string): Point {
    return a.id === me ? this.predicted : (this.actors.get(a.id)?.root.position ?? a);
  }
  /** How he strikes and is struck. Nothing that moves him or says what is to come knows of it. */
  private felt(feel: WorldFeel, a: Pose, at: Point, tick: number, { frame, me }: WorldLink, ahead: boolean) {
    if (a.kind === 'ronin') return { still: feel.still(a, tick), late: feel.follow(a, at, me, frame!, tick, this.about, ahead) };
    return a.kind === 'gate' ? {} : { still: feel.still(a, tick) };
  }
  /** Whether somebody has a reason to be ready for a fight. In a match everybody has. */
  private mood(a: Pose, { frame, staged }: WorldLink) {
    if (staged) return {};
    if (frame?.duel) return { foe: 0 };
    let foe = Infinity;
    for (const other of this.foes) foe = Math.min(foe, distance(a, other));
    return { foe, safe: frame?.area === 'shore' && !frame.run && safe(a) };
  }
  /** Whether he is on the other side of a match. The region only says so of what somebody does. */
  private rival(frame: Frame | undefined, { id }: Pose) {
    return frame?.duel?.opponents.includes(id) || undefined;
  }
  /** How much he wants to see of what others do. The choice is only there where the area can be tried. */
  private allies(frame: Frame | undefined) {
    return frame?.areaPreview ? this.settings.allyFx : undefined;
  }
  private get heavy() {
    return this.context.quality.level === 'low' || this.governor.given > freeStepsOf(this.context.quality.level) || this.governor.scale < 1;
  }
  /** What flies around the player. A swordsman is sent without a calling, and the others have no flying swords. */
  private swords(hero: Hero, { duel, practice }: Frame, { calling = 'sword' }: Pose): Family[] {
    if (calling !== 'sword') return [];
    if (duel) return [duel.blade];
    return practice ? (practice.scene?.pair ?? ['slash', 'crush']) : current(hero).pair;
  }
  /** The sword takes marks on its sheath. The other two callings wear a charm at the belt. */
  private sign(link: WorldLink, p: Point) {
    const twig = !!link.hero && !link.frame?.duel && !!heritage(link.hero)?.keeps.includes(0),
      gear = link.frame?.areaPreview && !link.frame.duel,
      near = [...this.actors.values()].filter(
        ({ actor, target: a }) =>
          ((isSword(actor.model) && (a.look || (twig && a.id === link.me) || (gear && a.weapon))) ||
            (gear && a.kind === 'ronin' && a.charm)) && distance(a, p) < Marks.reach,
      );
    if (near.length > Marks.people) near.sort((a, b) => distance(a.target, p) - distance(b.target, p));
    this.marks.begin();
    for (const { actor, target: a } of near.slice(0, Marks.people)) {
      const { body } = actor,
        bamboo = twig && a.id === link.me;
      if (isSword(actor.model)) {
        const hand = body.part('socket_hand_R'), sheath = body.part('socket_sheath');
        if (gear && (a.weapon || a.charm)) this.marks.add(hand, sheath, a.look ?? 0, bamboo, a);
        else this.marks.add(hand, sheath, a.look ?? 0, bamboo);
      } else if (gear && a.charm) this.marks.belt(body.part('spine'), a.charm);
    }
    this.marks.flush();
  }
  private leads(e: Effect, self: Point, frame: Frame) {
    this.effects.receive([e], self);
    this.hears(e, frame, self);
  }
  private hears(e: Effect, { area, winter }: Frame, self: Point = this.predicted) {
    this.onLead?.(e, self, area === 'lake' && winter);
  }
  /** `all`: everybody as this word of the region has them. */
  receive(frame: Frame, self: Pose, all: readonly Pose[] = this.about) {
    this.stamp = performance.now();
    this.mine = self.id;
    const { run } = frame;
    const sceneId = frame.area + ((run?.kind === 'hunt' ? run.kind + run.number : run?.boss) ?? frame.duel?.id ?? (frame.practice?.scene ? frame.practice.id : ''));
    const fresh = this.lastArea !== sceneId;
    if (fresh) {
      this.motion.reset();
      this.hand.reset();
      this.skills.reset();
      this.warnings.reset();
      this.feel?.reset();
      this.thrown.reset();
      this.turns.reset();
      this.impact = -Infinity;
      this.lastArea = sceneId;
      this.flashes = [];
      this.effects.clear();
      this.lens.clear();
      this.blades.clearMotion();
      for (const av of this.actors.values()) this.remove(av);
      this.actors.clear();
      Object.assign(this.shot, this.settings.looks && distance(self, origin) < 5 ? arenaShots.quiet : arenaShots.play);
    }
    this.motion.receive(frame, self, this.stamp);
    if (!fresh && self.hp < this.lastHp) this.pipeline.feedback.hurt = 0.62 * this.cast.flash;
    this.lastHp = self.hp;
    this.shown = frame;
    // Before the hits are told which blow they come from.
    if (frame.duel) frame = { ...frame, events: this.turns.receive(frame, self.id, all) };
    if (flags.layers) frame = { ...frame, events: withCuts(frame.events, flags.shine) };
    const { feel } = this;
    if (frame.duel) {
      frame = { ...frame, events: this.thrown.receive(frame, self.id, all) };
      // What is held or compared there is how they are shown, and not how the region has them.
      const { tick } = frame;
      all = all.map((a) => this.turns.known(a, tick));
    }
    if (feel) frame = { ...frame, events: feel.receive(frame, self, all) };
    else if (frame.areaPreview && !frame.duel) {
      const heavy = frame.events.find(e => e.type === 'swing' && !e.remote && e.amount === 3);
      if (heavy && frame.events.some(e => e.type === 'hit' && !e.remote && !e.hurt && e.amount)) {
        this.impact = this.stamp / 1000;
        this.shake = { at: 0, ...jolt };
        this.direction = self.face;
      }
      frame = { ...frame, events: this.hand.receive(frame.events, this.stamp) };
    }
    if (frame.craft) {
      frame = { ...frame, events: this.skills.receive(frame.events) };
      // Together with the other skills the second blow of Song Kình is felt, too.
      if (!feel && frame.events.some((e) => e.type === 'palm' && e.chained && !e.remote)) this.effects.field.shaken(fists.rush.marks.shake, self.face);
    }
    // Without the number of whoever fell he is gone at once, and leaves no ash.
    if (!flags.felled) frame = { ...frame, events: frame.events.map((e) => (e.type === 'death' ? { ...e, amount: undefined } : e)) };
    this.effects.receive(frame.events, self, this.allies(frame));
    for (const e of frame.events) {
      if (e.type === 'death' && e.amount) {
        // Only a confirmed death can keep a local model past its removal from the target list.
        const av = this.actors.get('m' + e.amount);
        if (av && !av.departed && distance(av.target, e) < 3) {
          const until = frame.tick + fallTime(av.target.kind, !this.settings.looks) * HZ;
          const pose = { ...av.target, x: e.x, z: e.z, hp: 0, warn: 0, anim: 'death', until };
          av.departed = { pose, since: this.stamp, tick: frame.tick };
        }
      }
      if (['dash', 'rush', 'parry', 'hit'].includes(e.type) || (e.type === 'act' && e.amount))
        this.map?.splash(e, e.type === 'dash' || e.type === 'rush' ? 0.9 : 0.5);
      if (e.remote) continue;
      if (e.type === 'parry' && e.amount) this.guarded = self.face;
      const word = answerText(linesNow(undefined), e, frame.areaPreview, frame.areaPreview || run?.kind === 'hunt');
      if (((e.type === 'hit' && e.amount) || e.type === 'heal' || word) && (e.type === 'shield' || distance(e, self) < 14))
        this.flashes.push({ ...e, age: 0, word });
      if (this.cast.flash && (e.type === 'parry' || e.type === 'hit' || e.type === 'cast'))
        this.cast.env.flash(
          e.x,
          1,
          e.z,
          flashColor(e),
          (e.type === 'parry' ? 2.5 : 0.85) * this.cast.flash,
          0.18,
        );
    }
    if (this.flashes.length > 24) this.flashes.splice(0, this.flashes.length - 24);
    return frame.events;
  }
  private readonly signPaths: Partial<Record<'next' | 'full' | 'hollow', Path2D>> = {};
  private text(text: string, x: number, y: number, color: string, size = 13, mark?: number | 'full' | 'hollow') {
    const g = this.g;
    if (x < 0 || x > this.w || y < 0 || y > this.h) return;
    g.font = '500 ' + size + 'px "Hon Kiem Text",sans-serif';
    g.textAlign = 'center';
    g.strokeStyle = 'rgba(10,13,21,.75)';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    // Preserve the released layout when the area is off. In the trial, use the HUD's own paths.
    if (mark !== undefined && !this.map?.preview) {
      text = (mark === 'hollow' ? '◇' : '◆') + (text && ' ' + text);
      mark = undefined;
    }
    const width = g.measureText(text).width;
    const margin = (width + (mark === undefined ? 0 : size)) / 2 + 6;
    if (x < margin || x > this.w - margin) return;
    if (mark !== undefined) {
      const shape = typeof mark === 'number' ? 'next' : mark;
      const path = this.signPaths[shape] ??= new Path2D(signs[shape]);
      g.save();
      g.translate(x - width / 2, y - size * 0.36);
      if (typeof mark === 'number') g.rotate(mark * Math.PI / 4);
      g.scale(size / 18, size / 18);
      g.translate(-8, -8);
      g.lineCap = 'round';
      g.lineWidth = 5;
      g.stroke(path);
      g.lineWidth = 1.8;
      g.strokeStyle = g.fillStyle = color;
      g.stroke(path);
      if (shape === 'full') g.fill(path);
      g.restore();
      if (!text) return;
      x += size / 2;
    }
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
  private placeLabel(x: number, y: number, width: number, height: number) {
    const left = x - width / 2,
      right = x + width / 2,
      top = y - height,
      bottom = y + 4;
    if (left < 4 || top < 4 || right > this.w - 4 || bottom > this.h - 4) return false;
    for (const r of this.occupied)
      if (right > r.left - 5 && left < r.right + 5 && bottom > r.top - 5 && top < r.bottom + 5) return false;
    this.occupied.push(new DOMRect(left, top, width, height + 4));
    return true;
  }
  private ring(p: Point, r: number, color: string, width = 2, fill = false) {
    const g = this.g;
    g.beginPath();
    for (let i = 0; i <= 32; i++) {
      const [x, y] = this.project(offset(p, (tau * i) / 32, r), 0.12);
      g.lineTo(x, y);
    }
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
    if (fill) {
      g.fillStyle = color + '26';
      g.fill();
    }
  }
  /** Two rails and the planks between them, for a narrow way that must not be left. */
  private rails({ from, to, half }: { from: Point; to: Point; half: number }, player: Point) {
    const g = this.g,
      way = toward(from, to);
    const line = (...ends: [number, number][]) => {
      for (const [i, [along, side]] of ends.entries()) {
        const [x, y] = this.project(offset(offset(from, way, along), way + Math.PI / 2, side * half), 0.1);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
    };
    g.strokeStyle = ink + 'aa';
    // Behind the camera a point has no place on the screen.
    for (let d = 0; d < distance(from, to); d++) {
      if (distance(player, offset(from, way, d)) > 11) continue;
      g.beginPath();
      for (const side of [-1, 1]) line([d, side], [d + 1, side]);
      g.lineWidth = 2.5;
      g.stroke();
      g.beginPath();
      line([d, -1], [d, 1]);
      g.lineWidth = 0.4;
      g.stroke();
    }
  }
  private fallingBamboo(stalks: TreeState[], player: Point) {
    const g = this.g;
    let danger = false;
    for (const { index, angle, time, hostile } of stalks) {
      const base = trees[index];
      if (time <= 0 || distance(player, base) > 15) continue;
      const edge = (along: number, side: number) => {
        const p = offset(offset(base, angle, along), angle + Math.PI / 2, side * fallHalfWidth);
        const [x, y] = this.project(p, 0.08);
        g.lineTo(x, y);
      };
      g.beginPath();
      if (!hostile) {
        edge(0, 0);
        edge(fallLength, 0);
        g.strokeStyle = '#e5985f88';
        g.lineWidth = 16;
        g.stroke();
        continue;
      }
      // Match the hit lane. Chevrons distinguish a slam from an ally's cut by shape alone.
      danger ||= underBamboo(base, angle, player);
      const color = this.settings.warning === 'yellow' ? '#ffe11f' : red;
      edge(0, -1);
      edge(0, 1);
      edge(fallLength, 1);
      edge(fallLength, -1);
      g.closePath();
      g.fillStyle = color + (time <= 18 ? '4d' : '29');
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = color;
      g.stroke();
      g.strokeStyle = color + 'cc';
      for (let d = 0.3; d < fallLength - 0.7; d += 1.1) {
        g.beginPath();
        edge(d, -1);
        edge(d + 0.65, 0);
        edge(d, 1);
        g.stroke();
      }
    }
    return danger;
  }
  private drawFx(dt: number) {
    const g = this.g;
    this.flashes = this.flashes.filter((e) => {
      e.age += dt;
      const t = e.age / (e.type === 'parry' ? 0.32 : 0.56);
      if (t > 1) return false;
      const [x, y] = this.project(e, 1.45);
      g.globalAlpha = 1 - t * t;
      if (e.type === 'shield') {
        // A thrown blade can reach past the visible court on a narrow screen.
        const cx = T.MathUtils.clamp(x, 40, this.w - 40);
        let baseline = T.MathUtils.clamp(y - 12 - 20 * t, this.h * 0.3, this.h * 0.7);
        // In portrait the two meters can sit directly over the guardians.
        for (const r of this.guards) {
          if (cx + 34 < r.left || cx - 34 > r.right || baseline + 4 < r.top || baseline - 20 > r.bottom) continue;
          baseline = r.top + r.bottom < this.h ? r.bottom + 24 : r.top - 8;
        }
        this.text(e.word, cx, baseline, ink, 16);
      } else if (e.type === 'parry') {
        this.text(e.word, x, y - 32, ink, 16);
      } else if (e.type === 'hit' && e.word) {
        // It follows a perfect guard, whose own word still stands over him.
        this.text(e.word, x, y + 24 - t * 40, ink, 16);
      } else if (e.type === 'hit' || e.type === 'heal') {
        this.text(
          (e.type === 'heal' ? '+' : '−') + e.amount,
          x + Math.sin(e.z * 30) * 17,
          y - t * 52,
          e.type === 'heal' ? jade : e.hurt ? red : '#ffdfbe',
          16,
        );
      }
      return true;
    });
    g.globalAlpha = 1;
  }
  /** The same haze over the same ground as in the Tower. */
  private breathe(haze: Haze, arena: boolean, share: number) {
    const { palette, season } = this.cast.env;
    haze.color.copy(palette.fog);
    haze.density = arena ? AIR : share * palette.fogDensity * Math.min(1, HAZE_DISTANCE / this.camera.position.distanceTo(this.eye));
    haze.mist = season!.mist;
    season!.drawAt(this.context.quality.level);
  }
  draw(link: WorldLink, dt: number, input: Point, goal: string) {
    if (this.w !== this.host.clientWidth || this.h !== this.host.clientHeight) this.resize();
    const begun = performance.now(),
      time = begun / 1000,
      frame = link.frame,
      self = link.actors.get(link.me);
    if (!frame || !self) return;
    const area = frame.area,
      winter = area === 'lake' && !!frame?.winter;
    // Fewer pixels help the graphics card alone. Its time goes unmeasured, as in the lake game outside of its tests.
    const fps = this.settings.targetFps,
      busy = pressure(this.cpuMs, null, fps) === 'CPU';
    if (this.settings.adaptive && this.governor.update(dt, !frame.combat, fps, busy)) this.resolution();
    const arena = !!frame.arena;
    if (
      !this.map || this.map.area !== area || this.map.winter !== winter || !!this.map.preview !== !!frame.areaPreview ||
      this.map instanceof ArenaStage !== arena
    ) {
      this.map?.dispose();
      this.map = arena
        ? new ArenaStage(this.context, this.glow, winter, frame.areaPreview)
        : new Shore(this.context, area, winter, this.glow, frame.areaPreview);
      this.scene.add(this.map.root);
      this.scene.fog = this.haze ?? new T.FogExp2(area === 'lake' ? 0xb0dbe9 : 0x958696, arena ? AIR : 0.024);
    }
    this.passed = dt;
    if (this.feel) this.motion.form = link.hero ? formOf(link.hero) : '';
    const local = this.motion.advance(dt, time * 1000, input, frame, self);
    this.about = [...link.actors.values()];
    this.paired = link.hero ? this.swords(link.hero, frame, self) : [];
    this.fightsWith = link.hero ? current(link.hero).pair : [];
    this.effects.skilled = !!frame.craft;
    this.effects.match = !!frame.duel?.strokes;
    this.effects.staged = arena;
    const p = this.predicted;
    const env = this.cast.env;
    const hall = frame.run?.kind === 'hunt' ? undefined : frame.run;
    const season = hall
      ? halls[hall.kind]
      : area === 'lake'
        ? 'winter'
        : seasonAt(p.x, p.z, env.biome);
    if (env.biome !== season && !env.turning) env.setBiome(season, p.x, p.z, true);
    if (env.air) env.air.still = this.calm.matches;
    const lit = this.rift.draw(frame, p, dt, this.calm.matches);
    if (env.season) env.season.power = lit;
    // Nobody walks into the arena, so its night is there at once.
    env.update(arena && env.turning ? 60 : dt);
    this.weather.update();
    const delta = 1 - Math.exp(-dt * 12);
    // The fox and her shadows sit all round the court, and whoever looks for her has to see every one of them.
    const maze = hall?.lord?.act === 'maze' && ['move', 'attack'].includes(hall.lord.motion);
    this.look.set(p.x, 0, p.z);
    if (frame.duel) {
      const d = frame.duel;
      const rival = [...link.actors.values()]
        // In the arena the one who has just fallen is still looked at.
        .filter((a) => d.opponents.includes(a.id) && (arena || a.hp > 0))
        .sort((a, b) => distance(a, p) - distance(b, p))[0];
      const focus = d.war ? court : (rival ?? ringCenter);
      this.look.x += T.MathUtils.clamp((focus.x - p.x) * 0.5, -4, 4);
      // While something is said above and below them, both stand a little lower than the middle.
      this.look.z += T.MathUtils.clamp((focus.z - p.z) * 0.5, -2, 2) - (arena && d.count ? 0.8 : 0);
    } else if (hall?.kind === 'giant') {
      // He stands at the edge and is as tall as a gatehouse: both have to be in the picture.
      const { shot, height, reach } = colossus,
        [dx, dz] = [rooted.home.x - p.x, rooted.home.z - p.z];
      frameBoth(this.fit, shot, this.camera.aspect, height, reach, dx, dz, shot.distance);
      // A little lower than in the Tower: here the lowest line of the picture belongs to what he carries.
      this.look.x += dx * (this.fit.share - 0.05);
      this.look.z += dz * (this.fit.share - 0.05);
    } else if (maze) {
      this.look.x += (court.x - p.x) * (1 - MAZE_SHARE);
      this.look.z += (court.z - p.z) * (1 - MAZE_SHARE);
    } else if (hall) {
      this.look.x += Math.max(-2.2, Math.min(2.2, (court.x - p.x) * 0.37));
      this.look.z += Math.max(-3.2, Math.min(1.7, (court.z - p.z) * 0.56));
    }
    const elsewhere = this.eye.distanceTo(this.look) > (hall ? 9 : 5);
    this.eye.lerp(this.look, elsewhere ? 1 : hall?.kind === 'giant' || hall?.kind === 'fox' ? 1 - Math.exp(-dt * 5) : delta);
    const quiet = this.settings.looks && !frame?.combat && distance(p, origin) < 5;
    let target: Shot = quiet ? arenaShots.quiet : arenaShots.play;
    for (const actor of link.actors.values())
      if ((actor.kind === 'warden' || actor.kind === 'gate' || isLord(actor.kind)) && distance(actor, p) < 14)
        target = actor.kind === 'gate' ? arenaShots.gate : arenaShots.boss;
    // In a hall everything is seen from a little farther off already.
    if (maze) target = { ...arenaShots.maze, distance: arenaShots.maze.distance / 1.14 };
    if (hall?.kind === 'giant') target = { ...colossus.shot, distance: this.fit.distance };
    if (this.lingers) target = ENDED;
    const shot = this.shot;
    for (const k of ['pitch', 'distance', 'lift', 'fov'] as const)
      shot[k] = elsewhere && hall ? target[k] : T.MathUtils.damp(shot[k], target[k], quiet ? 2 : 4, dt);
    if (link.staged) this.present(link);
    const still = this.calm.matches || !this.settings.looks;
    this.room = T.MathUtils.damp(this.room, local.anim === 'myriad' && !still ? 0.18 : 0, 2.6, dt);
    // Whatever may shake it says so itself: a third cut only where the area is tried, a skill wherever he has it.
    const age = time - this.impact;
    // Both stand eight metres apart when a round begins, and on an upright phone both have to be seen.
    const zoom =
      (link.staged ? 1 : this.w < this.h ? (arena && frame.duel ? 2.25 : 1.45) : frame.duel ? 1.23 : hall && hall.kind !== 'giant' ? 1.14 : 1) *
      (1 + this.room + stepBack(age, shareOf(this.settings.shake, !still), this.shake) + this.lens.far(this.effects.kit.now, shareOf(this.settings.shake, !still)));
    this.camera.position.set(
      this.eye.x,
      shot.lift + Math.sin(shot.pitch) * shot.distance * zoom,
      this.eye.z + Math.cos(shot.pitch) * shot.distance * zoom,
    );
    const recoil = kick(age, this.settings.shake, !still, this.shake),
      quake = tremble(age, this.settings.shake, !still, this.shake);
    const rx = Math.sin(this.direction) * recoil, rz = Math.cos(this.direction) * recoil;
    this.camera.position.x += rx;
    this.camera.position.y += quake;
    this.camera.position.z += rz;
    this.camera.lookAt(this.eye.x + rx, shot.lift + quake, this.eye.z + rz);
    if (Math.abs(this.camera.fov - shot.fov) > 0.001) {
      this.camera.fov = shot.fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
    if (this.map instanceof ArenaStage) this.map.aim(this.look);
    this.map.update(p, frame, dt, !!link.hero?.owned.includes('shrine'), this.camera.position, link.hero, this.facing(link));
    const palette = this.cast.env.palette;
    // The giant stands farther off than anybody else, and has to be seen.
    const thin = hall?.kind === 'giant' ? 0.5 : 1;
    if (this.haze) this.breathe(this.haze, arena, thin);
    else if (this.scene.fog) {
      (this.scene.fog as T.FogExp2).density = arena ? AIR : 0.024 * thin;
      if (frame.areaPreview || arena) this.scene.fog.color.copy(palette.fog);
      else this.scene.fog.color.setHex(area === 'lake' ? 0xb0dbe9 : 0x958696);
    }
    this.scene.fog?.color.multiplyScalar(lit);
    this.skyLight.color.copy(palette.hemiSky);
    this.skyLight.groundColor.copy(palette.hemiGround);
    this.skyLight.intensity = palette.hemiIntensity * lit;
    this.light.color.copy(palette.key);
    this.light.intensity = palette.keyIntensity * lit;
    this.light.position.copy(palette.keyDirection).multiplyScalar(24);
    this.light.position.x += p.x;
    this.light.position.z += p.z;
    this.light.target.position.set(p.x, 0, p.z);
    this.kept?.aim(p.x, p.z, palette.keyDirection);
    for (const [id, v] of this.actors) {
      const far = distance(p, v.target) > 42;
      const gone = v.departed;
      if (gone && !far && !link.actors.has(id)) {
        const age = (begun - gone.since) / 1000;
        const death = fallen(age, gone.pose.kind, !this.settings.looks);
        if (death) {
          v.actor.pose(gone.pose, dt, gone.tick + age * HZ, 0, 0, 0, 0);
          const body = v.actor.body;
          body.fx.flash.value = 0;
          body.fx.dissolve.value = death.dissolve;
          body.fx.edge.value.copy(SOUL_COLOR).multiplyScalar(0.7);
          body.setGlow(SOUL_COLOR, 0.6 * (1 - death.dissolve));
          v.shadow.visible = death.dissolve < 0.2;
          body.mesh.castShadow = death.dissolve < 0.5;
          continue;
        }
      }
      if (gone || far || !link.actors.has(id)) {
        this.remove(v);
        this.actors.delete(id);
        this.feel?.forget(id);
        this.thrown.forget(id);
        this.turns.forget(id);
        this.falls.forget(id);
      }
    }
    this.cast.relics ||= !!link.hero && enabled(link.hero, 'relics');
    if (link.hero && enabled(link.hero, 'falls') && learnsLate(STAND_IN)) this.fetch('bearing');
    if (this.cast.learned()) for (const { actor } of this.actors.values()) actor.learn();
    if (flags.clips) this.foes = [...link.actors.values()].filter((a) => a.hp > 0 && a.kind !== 'ronin' && a.kind !== 'dummy');
    for (const a of link.actors.values()) {
      if (distance(p, a) > 40 || isLord(a.kind)) continue;
      this.call(a, a.id === link.me);
      let v = this.actors.get(a.id);
      if (v && v.actor.model !== this.cast.modelOf(a)) {
        this.remove(v);
        v = undefined;
      }
      v ??= this.make(a, a.id === link.me);
      v.target = a;
      this.play(v, a === self ? local : a, dt, a === self, link, time, input);
    }
    this.letGo(begun);
    this.shadows.draw(this.actors.values(), !this.map.apart, this.actors.size);
    this.threats.draw(link.actors.values(), frame, p, time - this.stamp / 1000, dt, time, this.settings.patterns);
    this.waiting(link, frame, self, input);
    if (frame.ward && self.calling === 'seal') this.effects.held(frame.ward);
    if (frame.craft?.open && (!frame.duel || frame.duel.strokes)) {
      const passed = Math.max(0, time - this.stamp / 1000) * HZ;
      this.effects.opened(frame.craft.open.map(([id, left]) => [id, left - passed] as const), p, !isWay(local.anim));
    }
    if (link.hero !== this.judged) this.pure = pureWorn((this.judged = link.hero));
    this.effects.pure = this.pure && !this.calm.matches;
    const ahead = (frame.transit ?? 0) + Math.min(0.2, time - this.stamp / 1000) * HZ;
    this.lords.draw(frame, link.actors.values(), p, frame.tick + ahead, dt, time, begun);
    this.effects.kit.heavy?.wear(self.calling === 'fist');
    this.effects.kit.carved?.wear(self.calling === 'seal');
    this.effects.draw(
      dt, p, this.threats.fields, !!this.threats.active.size,
      this.effects.pure && this.threats.covers(p, this.effects.inked), this.calm.matches,
    );
    this.sign(link, p);
    if (link.hero)
      this.blades.draw(
        dt,
        time,
        this.actors.get(link.me)?.root.position ?? p,
        local,
        this.paired,
        frame.souls,
        link.actors.values(),
      );
    this.map.arrange(this.camera, this.light);
    this.cpuMs += (performance.now() - begun - this.cpuMs) * 0.08;
    this.meter.startFrame();
    this.map.reflect(p, dt);
    const feedback = this.pipeline.feedback;
    feedback.hurt = Math.max(0, feedback.hurt - 2 * dt);
    feedback.drain = T.MathUtils.damp(feedback.drain, healthDrain(self.hp, self.max, !!frame.dead, frame.areaPreview), 5, dt);
    feedback.still = T.MathUtils.damp(feedback.still, underWater(frame) ? 0.45 : 0, 8, dt);
    if (flags.layers) this.lens.draw(this.effects.kit.now, dt, this.pipeline, this.camera, shareOf(this.settings.shake, !still), !!this.threats.active.size, this.calm.matches);
    this.pipeline.render(this.scene, this.camera, palette, time);
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    if (link.staged) return;
    const t = linesNow(link.hero),
      read = wordsNow(link.hero);
    if (!this.measured || time - this.measured > 0.35) {
      this.measured = time;
      const controls = this.host.parentElement?.querySelectorAll<HTMLElement>(SOLID);
      this.guards = Array.from(controls ?? [])
        .filter((node) => !node.closest('[inert]'))
        .map((node) => node.getBoundingClientRect());
    }
    this.occupied = this.guards.slice();
    const [cx, cy] = this.project(p, 2.2);
    const foot = this.project(p)[1];
    const crowded =
      frame.combat && [...link.actors.values()].filter((a) => a.kind === 'ronin' && distance(p, a) < 8).length >= 6;
    const gateRisk = [...this.threats.active].some(([id]) => link.actors.get(id)?.kind === 'gate');
    const falling = this.fallingBamboo(frame.trees, p);
    if (frame.areaPreview && area === 'shore' && !frame.run && !frame.duel && distance(p, places.gate) < 25) {
      const gate = frame.gate;
      if (gate.phase === 'rest' && gate.result) {
        // Closed concentric seals after a loss, scattered bright pieces after a win.
        if (gate.result === 'lost') {
          for (const r of [0.8, 1.1, 1.4]) this.ring(places.gate, r, '#b5a0d2', 1.5);
        } else {
          for (let i = 0; i < 8; i++) this.ring(offset(places.gate, i * tau / 8, 1.6), 0.14, jade, 2, true);
        }
      } else if (gate.phase === 'fight' && !gateRisk) {
        for (let i = 0; i < gate.layer; i++) {
          const mark = offset(places.gate, -Math.PI / 2, 0.5 * (i - (gate.layer - 1) / 2));
          this.ring(mark, 0.2, gate.open ? jade : ink, 2, gate.open);
        }
      }
    }
    if (frame.duel || (frame.challenge && area === 'lake')) {
      // The floor of the arena ends where the ring does.
      if (!arena) this.ring(frame.duel?.war ? court : ringCenter, ringRadius, ink + 'bb', 2);
      for (const [i, l] of (frame.duel?.lights ?? []).entries()) {
        const color = l.owner === null ? ink : l.owner === frame.duel?.side ? jade : red;
        this.ring(l, 3, color, 2, true);
        const [x, y] = this.project(l, 0.2);
        this.text(t('field.lamp', { n: i + 1 }), x, y, color, 14, l.owner === null ? 'hollow' : 'full');
      }
    }
    const hunt = frame.run?.kind === 'hunt' ? frame.run : undefined;
    if (frame.run && !hunt) this.ring(court, 12, ink + '66', 1.5);
    const runes = frame.run?.marks ?? frame.practice?.scene?.marks;
    if (runes) {
      for (const m of runes) {
        const color = m.done ? jade : '#f1cc88',
          [x, y] = this.project(m, 0.25);
        this.ring(m, hunt && !m.label ? lampReach : 1.9, color, m.done ? 1 : 2, !m.done);
        if (m.label && this.placeLabel(x, y + 18, 90, 22)) this.text(m.label, x, y + 18, color, 14, m.done ? 'full' : 'hollow');
      }
    }
    if (frame.ward && self.calling !== 'seal') this.ring(frame.ward, 0.67, jade, 1.8);
    // Under the one who carries the lantern, so it is seen whom to guard.
    const bearer = this.actors.get(frame.practice?.scene?.bearer ?? '');
    if (bearer) this.ring(bearer.root.position, 0.9, '#f1cc88', 2.2);
    if (frame.practice?.scene?.lane) this.rails(frame.practice.scene.lane, p);
    if (gateRisk || falling) {
      const [x, y] = this.project(p, 2.1);
      // Leave room for the boss strip even with two lines of instructions.
      const warning = falling
        ? t('field.bambooComes')
        : t('field.outOfLight');
      const baseline = this.placeLabel(x, y, Math.max(160, warning.length * 8), 18) ? y : foot + 24;
      this.text(warning, x, baseline, ink, 16);
    }
    this.occupied.push(new DOMRect(cx - 32, cy - 15, 64, foot - cy + 20));
    if (frame.areaPreview) {
      const tick = frame.tick + (frame.transit ?? 0) + Math.max(0, time - this.stamp / 1000) * HZ;
      for (const source of this.warnings.live) {
        if (source.warn <= tick) continue;
        const [x, y] = this.project(source, 1);
        const edge = bearing(x, y, this.w, this.h);
        if (!edge) continue;
        const label = source.kind === 'wisp' ? t('field.wispShot') : t('field.dodge');
        const color = HOSTILE_COLOR.getStyle();
        // Keep the nearest imminent warning legible around the thumb buttons and vitals.
        for (const k of [1, 0.8, 0.6, 0.4]) {
          const left = cx + k * (edge.x - cx), top = cy + k * (edge.y - cy);
          if (!this.placeLabel(left, top, 86, 21)) continue;
          this.text(label, left, top, color, 17, edge.direction.turn ?? 'full');
          break;
        }
        break;
      }
    }
    const onTrail = (hunt || (frame.areaPreview && area === 'shore' && !frame.run)) && !frame.duel;
    /** Where the name of whoever covers the others stands. The two sentries share one. */
    const titles = new Map<string, [number, number]>();
    for (const [id, a] of link.actors) {
      const range = distance(self, a);
      if (range > 23) continue;
      const leads = onTrail && (a.style === 'leader' || a.style === 'lord');
      // The health of a gate or a warden stands at the top of the screen, unless he leads others.
      if (a.kind === 'gate' || isLord(a.kind) || (a.kind === 'warden' && !leads)) continue;
      const rival = frame.duel?.opponents.includes(id);
      const ally = frame.duel ? a.kind === 'ronin' && !rival : link.companions.has(id);
      if (a.kind === 'ronin') {
        if (id !== link.me && crowded && !ally && range < 8) continue;
        const at = id === link.me ? p : a;
        const pattern = a.style.startsWith('mark-') ? Number(a.style.slice(5)) : -1;
        const crest = crestDots[a.style] ?? 0;
        const color = rival ? red : frame.duel && id !== link.me ? jade : (patterns[pattern]?.color ?? style[a.style]);
        if (color || id === link.me) this.ring(at, 0.76, color ?? '#e9e6df77', color ? 2 : 1);
        if (frame.areaPreview && !frame.duel && !frame.combat && !crowded && range <= 5 && !this.warnings.live.length) {
          // Two small fixed marks at rest. A single loop or two for the blade, a bead or a pair for the charm.
          if (a.weapon === 'sun' || a.weapon === 'mist') {
            const point = offset(at, -Math.PI / 2, 0.76);
            this.ring(point, 0.15, a.weapon === 'sun' ? '#ffd48a' : patterns[1].color, 2);
            if (a.weapon === 'mist') this.ring(offset(point, 0, 0.21), 0.12, patterns[1].color, 1.5);
          }
          if (a.charm) {
            const point = offset(at, Math.PI / 2, 0.76);
            this.ring(point, 0.1, patterns[a.charm === 'coal' ? 2 : 0].color, 2.5);
            if (a.charm === 'coal') this.ring(offset(point, Math.PI, 0.2), 0.08, patterns[2].color, 2);
          }
        }
        if (pattern >= 0 || crest)
          for (let i = 0, n = crest || 3 + Math.floor(pattern / 5); i < n; i++)
            this.ring(offset(at, time * 0.35 + (i * tau) / n, 0.76), 0.06, color, 1);
        if (id === link.me) continue;
      }
      const [x, y] = this.project(a, a.kind === 'warden' ? 3 : 2.2);
      const other = a.kind === 'ronin',
        name = nameOf(a, read);
      if (!other && onTrail) {
        // Reserve the pack's HP strips and warning glyphs before placing the one shared title.
        if (leads || a.style === 'covered' || frame.ambushes)
          this.occupied.push(new DOMRect(x - 24, y - (a.warn ? 36 : 3), 48, a.warn ? 42 : 10));
        if (leads) {
          const title = a.style === 'lord' ? name : t('field.soulGuard');
          if (!titles.has(title)) titles.set(title, [x, y]);
          if (!a.warn) this.ring(a, a.kind === 'warden' ? 1 : 0.72, '#ffd48a', 2);
        } else if (a.style === 'covered' && !a.warn) this.ring(a, 0.56, silk, 1.5);
      }
      if ((other || a.kind === 'dummy') && !this.placeLabel(x, y, Math.max(48, name.length * 8), 28)) continue;
      if (other || a.kind === 'dummy')
        this.text(
          rival ? '× ' + name : name,
          x,
          y - 7,
          rival ? red : ally ? jade : other ? silk : ink,
          13,
          ally && !rival ? 'hollow' : undefined,
        );
      if (a.kind !== 'dummy') {
        g.fillStyle = '#170d14cc';
        g.fillRect(x - 21, y, 42, 4);
        g.fillStyle = leads && !other ? '#ffd48a' : rival ? red : ally ? jade : other ? silk : red;
        g.fillRect(x - 20, y + 1, (40 * a.hp) / a.max, 2);
      }
      const ticks = this.threats.active.get(id);
      if (ticks !== undefined) {
        const danger = ticks <= (frame.guard ? 9 : 7);
        const color = this.settings.warning === 'yellow' ? '#ffe11f' : red;
        this.text(danger ? '' : '!', x, y - 20, danger ? ink : color, 20, danger ? 'full' : undefined);
      }
    }
    if (onTrail) {
      for (const [title, [x, y]] of titles) {
        for (const rise of [15, 40, 64, 88, 112]) {
          if (this.placeLabel(x, y - rise, Math.max(90, title.length * 9), 18)) {
            this.text(title, x, y - rise, '#ffd48a', 15, 'full');
            break;
          }
        }
      }
      for (const b of hunt ? [] : boons) {
        const d = distance(self, b);
        if (d > 17) continue;
        this.ring(b, 2, jade, 1.5);
        const [x, y] = this.project(b, 2.4);
        const action = d > 2 ? t('field.boon') : frame.blessing ? t('field.blessed') :
          frame.combat ? t('field.outOfFight') : t('field.standStill');
        for (const top of [y, y - 30, y - 56, y + 84]) {
          if (!this.placeLabel(x, top, action.length * 8, 20)) continue;
          this.text(action, x, top, jade, 14);
          break;
        }
      }
      for (const i of frame.ambushes ?? []) {
        if (distance(self,camps[i]) > 20) continue;
        const [x, y] = this.project(camps[i], 2.9);
        if (distance(self, camps[i]) <= 14) {
          const warning = t('field.ambush');
          const left = T.MathUtils.clamp(x, 87, this.w - 87);
          const top = T.MathUtils.clamp(y, 44, this.h - 40);
          for (const shift of [0, 24, -20]) {
            if (!this.placeLabel(left, top + shift, 160, 18)) continue;
            this.text(warning, left, top + shift, silk, 14);
            break;
          }
        }
        // Broken arc distinguishes the boundary from an incoming attack.
        if (!this.warnings.live.length) {
          g.setLineDash([5,8]);
          this.ring(camps[i], trigger, '#e9e6dfab', 1.6);
          g.setLineDash([]);
        }
      }
    }
    const named: [string, Point][] = arena ? [] : Object.entries(marks(area));
    if (!arena && area === 'shore' && !frame.run && !frame.duel && link.hero && gateIsOpen(link.hero)) named.push(['tower', towerDoor]);
    for (const [id, b] of named) {
      const d = distance(self, b);
      if (
        d > 16 ||
        d < 3 ||
        id.startsWith('camp') ||
        id === 'dock' ||
        id === 'contest' ||
        id === 'dummy' ||
        id === 'gate' ||
        (id === 'boss' && [...link.actors.values()].some((a) => a.kind === 'warden'))
      )
        continue;
      const [x, y] = this.project(b, 2.6);
      const label = (id === 'tower' ? t('glossary.tower') : opening(placeIn(read, area, id))) + ' · ' + Math.ceil(d) + ' m';
      if (this.placeLabel(x, y, label.length * 8 + (id === goal ? 24 : 8), 21))
        this.text(label, x, y, ink, 14, id === goal ? 'full' : undefined);
    }
    const lent = frame.duel ? undefined : this.map.lent(self);
    for (const who of frame.duel ? [] : [...this.map.company, ...(lent ? [lent] : [])]) {
      if (distance(self, who) > 6) continue;
      const [x, y] = this.project(who, who.y + 1.8);
      const name = opening(read('said' in who ? who.said : say(`chronicle.visitor${who.chapter}` as 'chronicle.visitor0')));
      if (this.placeLabel(x, y, name.length * 8, 21)) this.text(name, x, y, silk, 13);
    }
    if (frame.area === 'lake' && frame.winter && !frame.iceOpen && !arena) {
      const edge = marks('lake').ice;
      const [x, y] = this.project(edge, 0.3);
      if (distance(edge, self) < 13) {
        this.ring(edge, 4, ink, 1);
        this.text(t('field.lureSlam'), x, y + 22, ink);
      }
    }
    this.drawFx(dt);
  }
  dispose() {
    this.closed.abort();
    const target = window as Window & { __HON_KIEM__?: { world?: WorldView } };
    if (target.__HON_KIEM__?.world === this) Reflect.deleteProperty(target, '__HON_KIEM__');
    this.weather.dispose();
    this.lords.dispose();
    this.effects.dispose();
    this.blades.dispose();
    this.threats.dispose();
    this.marks.dispose();
    this.rift.dispose();
    for (const av of this.actors.values()) this.remove(av);
    this.map?.dispose();
    this.cast.dispose();
    this.shadows.dispose();
    this.disk.dispose();
    this.blob.dispose();
    this.glow.dispose();
    this.light.shadow.dispose();
    this.pipeline.dispose();
    this.meter.dispose();
    this.canvas.dispose();
    this.assets.dispose();
    this.canvas.domElement.remove();
    this.hud.remove();
  }
}
