/** Owns the renderer, the simulation, every visual system and the frame loop. */
import { Group, MathUtils, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three';
import { enterLandscape, leaveLandscape } from './landscape';
import { RULES } from 'virtual:rules';
import { cueDelay, stamp, type Presented } from './combatClock';
import { compatible } from '../storage/compat';
import { flushed } from '../storage/database';
import { trained } from './loadouts';
import { schoolEnabled, readSchool, schoolResult, finishSchool } from '../storage/school';
import { Lesson } from './manual';
import { GATES, routes, seasons, gifts, newRush, clearGate, type Mutator, type Rush } from './rush';
import { FrameProfiler } from './profiler';
import { recordBench, route } from './benchmark';
import { weekly } from './weekly';
import { checkpoint, clearCheckpoint, saveCheckpoint } from './checkpoint';
import { ReplayIndex } from './replayIndex';
import { archive, blankMastery, journal, train, type Entry } from './history';
import { rehearse, PracticeStats, type Practice } from './practice';
import { Soundscape, type SoundLevel } from '../audio/Soundscape';
import type { RunResult, Span } from '../../server/protocol';
import { AEGIS, ARMY, BIOME_NAMES, BIOME_ORDER, BLADES, BLESSINGS, BLESSING_ORDER, BONDS, COUNTERS, CRANE, CRESCENT, DIPPER, DUEL, FERRY, FORMATIONS, FOX, GATE, GROVE, GUARD, IAIDO, ICE, INTENT, isBoss, isBossWave, isLord, ISSEN, LAST, LEVIN, MADA, MYRIAD, OATH, OATHS, OFFER, OMENS, ORDEAL, PARRY, POINT, RELICS, RIDE, RUSH, SHADE, SPIDER, STILL, TAM_THUC, TEMPER, TICK, TOAD, TOLL, TRUNG_LANG, VOLATILE, WHEEL, WIND } from '../game/config';
import { bondOf, isBonded, wakenedBy } from '../game/bonds';
import { isDaily } from '../game/daily';
import { bellRested } from '../game/formation';
import { isCutReady } from '../game/issen';
import { lastingPower } from '../game/progression';
import { omenOf } from '../game/signs';
import { outcomeOf } from '../game/replay';
import { createSim } from '../game/sim';
import { recorded,openTape } from '../game/tape';
import { answerTo } from '../game/wounds';
import type { ArmsId, BiomeId, EliteTrait, EnemyKind, Exhibit, GameEvent, OfferState, PlayerInput } from '../game/types';
import { flags } from '../flags';
import { speak, t } from '../i18n';
import { Ladder } from '../net/ladder';
import { createActorSystems } from '../render/actors';
import { Flinch } from '../render/actors/flinch';
import { LoadedAssets } from '../render/assets';
import { AssetScheduler, family, groups } from './AssetScheduler';
import { Latecomer } from '../render/late';
import { Sight, threatsOf } from '../render/beyond';
import { CameraRig } from '../render/camera';
import { foxAnchors } from '../render/actors/tails';
import type { FrameInfo, PlayerAnchors, QualityLevel, RenderContext, SceneSystem } from '../render/contracts';
import { Environment } from '../render/environment';
import { GpuMemory } from '../render/gpuMemory';
import { PassMeter } from '../render/meter';
import type { PaintStyle } from '../render/painting';
import { setWarning } from '../render/palette';
import { PostPipeline } from '../render/post';
import { pressure,defaultQuality, Governor, QUALITY, settingsFor, stepsOf } from '../render/quality';
import { Stage } from '../render/stage';
import { Stillness } from '../render/stillness';
import { createVfxSystems } from '../render/vfx';
import { createWorldSystems } from '../render/world';
import { count, rankAt, roman } from '../ui/format';
import { tidings } from '../ui/habits';
import { groupAt, Way, type Group as PageGroup } from '../ui/hub/way';
import { readPanels } from '../ui/panels';
import { towerBook } from '../ui/towerPages';
import { PLEDGE, type FightSample, type GameCommands, type HudBanner, type HudState, type HudStore, type Screen } from '../ui/store';
import { readArms, writeArms } from './arms';
import { enter, judge, readDuels, writeDuels } from './duels';
import { ALWAYS, Feeling, LAST_OF_WAVE, type Feel } from './feel';
import { InputController } from './input';
import { keymapOf, TOWER } from './commands';
import { readLayout } from './keys';
import { readChosen, settingsOf, SHARE, writeChosen, type Chosen, type Settings } from './settings';
import { Ledger, Recent, windupsOf } from './ledger';
import { readRecord, surpasses, writeRecord, type RunRecord } from './record';
import { fell, forge, isKnown, meet, readSouls, writeSouls } from './souls';

const MAX_STEPS = 5;
const HUD_INTERVAL = 1 / 12;
/** Milliseconds between two frames while the run is paused. Nothing moves then but water and leaves, behind a veil. */
const PAUSED_FRAME = 1000 / 15;
/** Seconds between two looks at where the interface lies. */
const PANELS_INTERVAL = 0.4;
/** Seconds for which the camera stands back when a zone ends and its season goes. */
const BEHOLD = 2.4;
/** Seconds between the last blow of a duel and the word about it. A boss takes longer to fall. */
const VERDICT = { boss: 3, others: 1.5 };
/** Metres above the water at which the label of a lotus ends, just over its sign. */
const LABEL_HEIGHT = 2.55;
const SIGN_HEIGHT = 1.5;
/** From this shake of the camera on, a gamepad shakes as well. */
const FELT = 0.18;
/** With so many foes about, it is time to tell him of the bell. */
const CROWD = 5;
/** Radians a second with the right stick all the way over. */
const LOOK = { turns: 2.4, tilts: 1.3 };
/** A picture is taken larger than the screen, up to this many pixels along its longer side and in all. */
const PICTURE = { longest: 2560, pixels: 3.7e6 };
/** The share of a blow's flash that stays in a picture. */
const FLINCH = 0.2;
/** What only tells how the fight stands. */
const NOT_PAINTED = ['vfx.bars', 'vfx.numbers', 'vfx.lockon', 'vfx.pointing', 'vfx.beyond'];
/** Name of each trait, and what to know about it. */
const ELITES: Record<EliteTrait, readonly [string, string]> = {
  aegis: [AEGIS.name, 'It shields the others: bring it down first'],
  volatile: [VOLATILE.name, 'Its core bursts after death, and spares nobody'],
  shade: [SHADE.name, 'It turns to smoke and comes out behind you'],
};
const IDLE: PlayerInput = { moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false, wheel: false, myriad: false, formation: false, cycleTarget: false, toggleAuto: false };

/** The old one if nothing in it has changed, so that nobody is told for nothing. */
const keep = <T extends object>(old: T | null, next: T): T => (old && (Object.keys(next) as (keyof T)[]).every((key) => Object.is(old[key], next[key])) ? old : next);

export class GameApp implements GameCommands {
  private readonly core = createSim();
  readonly sim = recorded(this.core);
  private offline = false;
  private defeat: { bytes: Uint8Array; seed: number; tick: number } | null = null;
  private restoring: { next: () => boolean; ticks: number } | null = null;
  private gains = blankMastery();
  private index?: ReplayIndex;
  private playback: { run: Entry; next: () => boolean; rate: number; goal: number | null } | null = null;
  readonly input: InputController;
  readonly renderer: WebGLRenderer;

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.5, 140);
  private readonly env = new Environment('spring');
  private readonly rig = new CameraRig(this.camera);
  private readonly sight = new Sight();
  private readonly size = new Vector2();
  private readonly post: PostPipeline;
  readonly meter: PassMeter;
  readonly memory: GpuMemory;
  private readonly ledger = new Ledger();
  /** The seconds that went to hit-stop. */
  private readonly halts = new Recent<'hitstop'>();
  private readonly governor: Governor;
  readonly sound = new Soundscape();
  private readonly ladder: Ladder;
  private readonly abort = new AbortController();
  private readonly anchors: PlayerAnchors = {
    root: new Vector3(),
    chest: new Vector3(0, 1.2, 0),
    back: new Vector3(0, 1.3, -0.3),
    sheath: new Vector3(0, 0.9, 0),
    hat: new Vector3(0, 1.8, 0),
    handL: new Vector3(0, 1, 0),
    bladeBase: new Vector3(),
    bladeTip: new Vector3(),
  };
  private readonly resize: ResizeObserver;
  private assets: LoadedAssets | null = null;
  private ctx: RenderContext | null = null;
  private systems: SceneSystem[] = [];
  /** Everybody in the book, in every wave and in every duel can be shown. */
  private complete = false;
  private raf = 0;
  private framesEnabled = false;
  private contextGeneration = 0;
  private last = 0;
  private polled = 0;
  private time = 0;
  private accumulator = 0;
  private hitstop = 0;
  private hitstopRest = 0;
  private hitstopWeight = 0;
  // Preserve tick boundaries for sound without dispatching visual events mid-simulation.
  private readonly batches: Presented[][] = [];
  private readonly freeBatches: Presented[][] = Array.from({length:MAX_STEPS},()=>[]);
  private readonly feeling = new Feeling();
  /** What has been explained in this run. Once is enough. */
  private readonly told = new Set<string>();
  /** How often he has dashed in this run. */
  private dashes = 0;
  /** Claws raised against him, until he has heard what his sword can do about them. */
  private claws = 0;
  /** Volleys thrown. */
  private volleys = 0;
  private trials = 0;
  /** The record this run has to beat. */
  private toBeat: RunRecord | null = null;
  private readonly stillness = new Stillness();
  /** The moment in the lives of the enemies that the last frame showed. */
  private foeNow = 0;
  private readonly frameInfo: FrameInfo = { dt: 0, simDt: 0, time: 0, alpha: 0, foeAlpha: 0, foeDt: 0 };
  /** Real seconds of slow motion left. */
  private slowLeft = 0;
  private inkLeft = 0;
  /** The bosses whose entrance he has seen in this run. */
  private readonly presented = new Set<EnemyKind>();
  /** Seconds until the end of a duel is announced, and how it was won. */
  private verdictLeft = 0;
  private won: { unscathed: boolean } | null = null;
  private training: PracticeStats | null = null;
  private paused = false;
  /** Through the pages that lie over the title or the pause, with the switch `hub`. */
  private readonly way = new Way(towerBook);
  /** They were opened from the fight itself, without the pause. */
  private straight = false;
  /** Pixels for every one on the screen while a picture is taken. */
  private finer = 1;
  /** The graphics context is gone, and with it everything on the graphics card. */
  private lost = false;
  /** Where to go on once it is back; null as long as nothing has been loaded. */
  private interrupted: Screen | null = null;
  private disposed = false;
  private resized = false;
  private screenRatio = 1;
  private readonly profiler = new FrameProfiler();
  private profiling = false;
  private wall = 0;
  private cpuUpdateMs=0;
  private updateStart=0;
  private cpuLimited=false;
  private hudTimer = 0;
  private panelsTimer = 0;
  /** The labels over the lotuses, the lotuses they belong to, and the offer the interface knows about. */
  private readonly labels: (HTMLElement | null)[] = [];
  private lotuses: readonly { x: number; z: number }[] = [];
  private offer: OfferState | null = null;
  private readonly spot = new Vector3();
  private bannerId = 0;
  private audible: Exclude<SoundLevel, 'off'> = 'full';
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  /** What the player has set, and what that comes to on this device. */
  private chosen = readChosen();
  private settings: Settings;
  /** He has turned auto-slash on or off while the fight stood still. The simulation hears of it with the next tick. */
  private turnsAuto = false;
  private perfTime = 0;
  private perfFrames = 0;
  /** Milliseconds the page has been at work since the last sample. */
  private perfBusy = 0;
  /** Turned off by the automated check, which needs a stable resolution. */
  adaptive = true;
  /** Stops the simulation but keeps drawing, so the automated check can photograph an exact moment. */
  frozen = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly hud: HudStore,
    private readonly fitting: QualityLevel = defaultQuality(),
    private readonly prepareRuns = true,
  ) {
    this.settings = settingsOf(this.chosen, { quality: fitting, calm: this.motion.matches });
    const { quality } = this.settings;
    this.governor = new Governor(stepsOf(quality));
    // MSAA happens on the HDR target, so the canvas itself needs neither samples nor depth.
    this.renderer = new WebGLRenderer({ antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    const canvas = this.renderer.domElement;
    canvas.className = 'game-canvas';
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    this.memory = new GpuMemory(this.renderer.getContext() as WebGL2RenderingContext);
    this.meter = new PassMeter(this.renderer);
    // While developing, the panel stays open when the game is loaded anew.
    this.meter.timing = this.hud.get().debug;
    this.post = new PostPipeline(this.renderer, this.meter, settingsFor(quality, window.devicePixelRatio));

    this.input = new InputController(host, {
      onPause: () => (this.hud.get().sandboxOpen ? this.showSandbox(false) : this.hud.get().settingsOpen ? this.closeSettings() : this.painting ? this.closePicture() : this.paused ? this.resume() : this.pause()),
      onDebug: () => this.toggleDebug(),
      onBiome: (index) => this.setBiome(BIOME_ORDER[index]),
      onSound: () => this.toggleSound(),
      onDevice: (pad) => {
        this.hud.set({ pad });
        if (pad && this.input.enabled) this.tellKeys();
      },
      onPadPress: () => this.sound.wake(),
      onPadLost: () => this.pause(),
      onLook: (x, z, away, dt) => {
        const { screen } = this.hud.get();
        if (screen !== 'picture' && screen !== 'record') return;
        this.rig.turn(-x * LOOK.turns * dt, z * LOOK.tilts * dt);
        this.rig.approach(Math.exp(away * dt));
      },
      onPicture: () => (this.painting ? this.closePicture() : this.openPicture()),
      onSelect: () => this.openLast(),
      onGroup: (step) => {
        if (this.way.trail.length) this.go(() => this.way.turn(step));
      },
      onPage: (page) => page !== 'party' && this.openGroup(page === 'book' ? 'arts' : 'map'),
    });
    this.input.bind(keymapOf(this.settings, TOWER));
    const options = { signal: this.abort.signal };
    canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        // Without this the browser would not bring it back.
        event.preventDefault();
        this.pause();
        this.lost = true;
        this.memory.onContextLost();
        this.contextGeneration++;
        this.framesEnabled = false;
        cancelAnimationFrame(this.raf);
        this.saveBest();
        this.sound.sleep(true);
        const { screen } = this.hud.get();
        // It can be lost a second time while it is coming back.
        if (screen !== 'error') this.interrupted = screen === 'loading' ? null : screen;
        this.hud.set({
          screen: 'error',
          error: this.interrupted ? 'The graphics card was reset. The game goes on as soon as it is back. If nothing happens, reload the page.' : 'The graphics card was reset while the game was loading. Reload the page.',
        });
      },
      options,
    );
    canvas.addEventListener('webglcontextrestored', () => void this.recover(), options);
    document.addEventListener(
      'visibilitychange',
      () => {
        this.sound.sleep(document.hidden || this.lost);
        if (document.hidden) {
          this.pause();
          cancelAnimationFrame(this.raf);
        } else if (this.framesEnabled) this.startFrames();
      },
      options,
    );
    // Resizing clears the canvas, so it waits for the next frame, which draws right after.
    this.resize = new ResizeObserver(() => (this.resized = true));
    this.resize.observe(host);
    this.motion.addEventListener('change', () => this.applySettings(), options);
    const duels = readDuels();
    this.hud.set({ screen: 'loading', progress: 0, error: null, best: readRecord(), souls: readSouls(readRecord()), duels, arms: readArms(duels) });
    this.applySettings();
    this.ladder = new Ladder(this.hud, prepareRuns);
    if (new URLSearchParams(location.search).has('automation')) {
      Object.assign(window, { __HON_KIEM__: { app: this, sim: this.sim, hud: this.hud } });
    }
  }

  private readonly startup: Record<string, number> = {};
  private mark(stage: string): void {
    this.startup[stage] = performance.now();
    performance.mark('hk.' + stage);
  }

  exportBenchmark(): void {
    if (!this.training) return;
    const { width, height } = this.renderer.domElement;
    const report = {
      build:import.meta.url.split("/").pop(), rules:RULES, adaptive:this.settings.adaptive, comparison:this.hud.get().benchNote,
      seed: this.sim.state.seed, setup: this.hud.get().practice, summary: this.training.summary(),
      actions:this.training.timeline,
      intervalsMs: this.training.intervalsMs(), startupMsSinceNavigation: this.startup,
      parseMs: Object.fromEntries(performance.getEntriesByType('measure').filter(e => e.name.startsWith('hk.parse.')).map(e => [e.name, e.duration])),
      viewport: [width, height], dpr: this.renderer.getPixelRatio(), quality: this.ctx?.quality,
      profile:this.profiler.report(), diagnostics: this.meter.timing, passes: this.meter.report(), memory: this.renderer.info.memory,
      gpuMemory: this.memory.report(),
      programs: this.renderer.info.programs?.length,
    };
    const a = document.createElement('a');
    a.download = 'hon-kiem-benchmark.json';
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report)], { type: 'application/json' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  async load(): Promise<void> {
    this.mark('engine');
    try {
      let reported = -1;
      const layout = readLayout().then(() => this.mark('layout'));
      const audio = this.sound.prepare().then(() => this.mark('audio'), error => ({ error }));
      const assets = await LoadedAssets.load(import.meta.env.BASE_URL, (progress) => {
          const percent = Math.floor(progress * 100);
          if (percent !== reported) this.hud.set({ progress: percent / 100 });
          reported = percent;
        }, this.abort.signal);
      this.mark('models');
      if (this.disposed) {
        assets.dispose();
        return;
      }
      this.assets = assets;
      const { renderer, scene, camera, env, anchors } = this;
      const ctx: RenderContext = { renderer, scene, camera, env, anchors, dragon: { present: false, mouth: new Vector3(), spine: [] }, giant: { present: false, mouth: new Vector3(), brow: new Vector3(), heart: new Vector3(), palms: [new Vector3(), new Vector3()], splashes: [] }, fox: foxAnchors(), stages: { own: new Stage(), rival: new Stage() }, meter: this.meter, panels: [], assets, quality: settingsFor(this.settings.quality, window.devicePixelRatio, this.governor.given) };
      ctx.waitingFor = name => {
        const pack = family(name);
        return pack === 'guardians' ? !!this.sim.state.guard.guardian : this.scheduler.needed(this.sim.state) === pack;
      };
      this.ctx = ctx;
      const world = createWorldSystems(ctx);
      const actors = createActorSystems(ctx);
      const vfx = createVfxSystems(ctx);
      this.systems = [...world, ...actors.systems, ...vfx.systems];
      this.applySize();
      // Compile every shader now rather than on the first swing.
      this.mark('systems');
      this.frame(0, false);
      const [sound] = await Promise.all([audio, this.post.compile(scene, camera).then(() => this.mark('shaders')), layout]);
      if (sound) throw sound.error;
      if (this.disposed || this.lost) return;
      this.frame(0);
      if (this.lost) return;
      this.rig.snap();
      this.mark('title');
      this.hud.set({ screen: 'title', progress: 1 });
      this.startFrames();
      if (!this.prepareRuns) return;
      void this.loadLate(assets, async () => { await Promise.all([actors.loadBosses(), vfx.loadEffects()]); }).catch(error => {
        if (!this.disposed) this.hud.set({ screen:'error', error: String(error) });
      });
    } catch (error) {
      if (this.disposed || this.lost) return;
      this.hud.set({ screen: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  }

  /** Brings in those who are met later in a run, while he looks at the title or is already fighting. */
  private readonly scheduler = new AssetScheduler();
  private async loadLate(assets: LoadedAssets, loadCode: () => Promise<void>): Promise<void> {
    const { signal } = this.abort;
    const code = loadCode().then(() => true, () => false);
    let pause = 2;
    while (!signal.aborted) {
      const pack = this.scheduler.next(this.sim.state);
      if (!pack) break;
      try {
        await assets.loadLate(signal, fraction => {
          const preparing = pack + ' · ' + Math.floor(fraction * 100) + '%';
          if (this.hud.get().preparing !== preparing) this.hud.set({ preparing });
        }, groups[pack]);
      } catch {
        if (signal.aborted) return;
        this.hud.set({ preparing: 'Download paused · retrying in ' + pause + 's' });
        await new Promise(resolve => setTimeout(resolve,pause*1000));
        pause = Math.min(30,pause*2);
        continue;
      }
      if (signal.aborted) return;
      if (!await code) {
        this.pause();
        this.hud.set({screen:'error', error:'Encounter code failed to load. Check the connection and reload.'});
        return;
      }
      pause = 2;
      this.hud.set({preparing:'Preparing shaders…'});
      await this.prepareGroup(pack);
      if (signal.aborted) return;
      this.scheduler.ready.add(pack);
      this.mark('ready.' + pack);
    }
    if (signal.aborted) return;
    await this.prepareGroup('guardians');
    if (signal.aborted) return;
    this.mark('encounters');
    this.complete = true;
    this.hud.set({ awaits: false });
  }

  private async prepareGroup(pack: ReturnType<typeof family>): Promise<void> {
    const late = this.systems.filter((system) => system instanceof Latecomer).filter(system => family(system.name) === pack);
    const encounters = new Group();
    encounters.name = 'encounters.' + pack;
    this.scene.add(encounters);
    // Yield between small batches instead of sleeping 30 ms per system.
    let deadline = 0;
    for (const system of late) {
      if (performance.now() >= deadline) {
        await this.quiet();
        deadline = performance.now() + 5;
      }
      if (this.disposed) return;
      system.prepare(encounters);
    }
    await this.quiet();
    if (this.disposed) return;
    await this.post.compileEncounters(this.scene, this.camera, encounters);
    await this.quiet();
    if (this.disposed) return;
    this.post.castOnce(this.scene, this.camera, encounters);
    for (const system of late) system.show(this.sim.state);
  }

  /** Until a stutter would not matter: nobody is about, or the fight waits for just this. */
  private async quiet(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    while (!this.disposed && (this.lost || !(this.calm || this.paused || this.held))) {
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  }

  /** The fight asks for somebody whose model is not there yet. */
  private get held(): boolean {
    return !this.complete && (!!this.scheduler.needed(this.sim.state) || !!this.sim.state.guard.guardian);
  }

  /** Goes on where the loss of the graphics context broke off. three uploads everything again by itself. */
  private async recover(): Promise<void> {
    const { interrupted, contextGeneration } = this;
    if (!interrupted || this.disposed) return;
    this.meter.onContextRestored();
    // The inspector may have been opened meanwhile.
    this.meter.timing = this.hud.get().debug;
    for (const system of this.systems) system.onContextRestored?.();
    this.lost = false;
    this.frame(0, false);
    await this.post.compile(this.scene, this.camera);
    // It may be gone again by now.
    if (this.disposed || this.lost || contextGeneration !== this.contextGeneration) return;
    this.frame(0);
    if (this.lost) return;
    this.sound.sleep(document.hidden);
    this.hud.set({ screen: interrupted, error: null });
    this.interrupted = null;
    this.startFrames();
  }

  private startFrames(): void {
    cancelAnimationFrame(this.raf);
    this.last = this.polled = performance.now();
    this.framesEnabled = true;
    if (!document.hidden) this.raf = requestAnimationFrame(this.tick);
  }

  // --- Commands from the interface ---------------------------------------

  start(): void {
    if (!this.ctx || this.lost) return;
    this.clearUp();
    this.toBeat = this.hud.get().best;
    this.presented.clear();
    this.sim.startRun({ seed: this.ladder.begin(), biome: this.sim.state.biome, arms: this.hud.get().arms });
    this.setOut();
  }

  /** The trial brings its own season and arms, and it is nobody's farthest run: the board of the day is the only one it counts for. */
  startDaily(): void {
    if (!this.ctx || this.lost) return;
    this.clearUp();
    const seed = this.ladder.beginDaily();
    if (seed === null) return;
    this.toBeat = null;
    this.presented.clear();
    this.sim.startRun({ seed });
    this.setOut();
  }

  private slot=0;
  private retrySave = false;
  localRun(resume: boolean, previous=false,slot=0): void {
    if(![0,1,2].includes(slot))return;
    if (!this.ctx || this.lost) return;
    const saved = resume ? checkpoint(RULES,previous,slot) : null;
    if (resume && !saved && !previous) return this.localRun(true,true,slot);
    this.retrySave = resume && !previous;
    if (resume && !saved) return;
    this.closeSettings();
    this.clearUp();
    this.slot=slot;
    this.offline = true;
    this.toBeat = null;
    this.accumulator = 0;
    this.hud.set({ offline: true, checkpointNote: '' });
    if (saved) {
      try {
        const bytes = Uint8Array.from(atob(saved.tape), c => c.charCodeAt(0));
        this.restoring = { next: this.sim.resumeTape(bytes, saved.seed), ticks: saved.ticks };
        this.hud.set({ screen: 'replay', checkpointNote: 'Restoring wave ' + saved.wave });
      } catch { this.failedRestore(); }
    } else {
      clearCheckpoint(this.slot);
      this.sim.startRun({ seed: Math.floor(Math.random() * 2 ** 31), biome: this.sim.state.biome, arms: this.hud.get().arms });
      this.setOut();
    }
  }

  /** Replay just the prefix on the unrecorded core. The original submission is already closed. */
  rewind(seconds: number): void {
    const loss = this.defeat;
    if (!loss || ![3,5,10].includes(seconds) || this.lost || this.restoring ||
        !['dead','paused'].includes(this.hud.get().screen)) return;
    this.sim.toTitle();
    this.training = new PracticeStats();
    this.toBeat = null;
    this.paused = false;
    this.input.release();
    this.input.enabled = false;
    this.accumulator = this.hitstop = this.slowLeft = 0;
    this.hud.set({ screen:'replay', drill:seconds, banner:null, checkpointNote:'Rewinding…' });
    try {
      const ticks=Math.max(1,loss.tick - Math.round(seconds/TICK));
      if(this.index) {this.index.seek(ticks,true);this.refreshSeek();}
      else this.index=new ReplayIndex(this.core,loss.bytes,loss.seed,this.ledger);
      this.restoring = { next:this.index.next, ticks };
    } catch { this.toTitle(); }
  }

  private failedRestore(){
    this.restoring=null;
    if (this.offline && this.retrySave && checkpoint(RULES,true,this.slot)) {
      // Do not finalize a partially reconstructed world or delete either generation.
      this.sim.toTitle();
      return this.localRun(true,true,this.slot);
    }
    this.toTitle();
    this.hud.set({screen:'error',error:'Recording incomplete. Reload to choose another save.'});
  }

  private restoreSlice(): void {
    const restore = this.restoring!;
    try {
      const deadline = performance.now() + 5;
      while (this.core.state.tick < restore.ticks && performance.now() < deadline) {
        if (!restore.next()) throw Error('Incomplete recording');
        this.ledger.advance(TICK);
        for (const event of this.sim.drainEvents()) {
          this.ledger.onEvent(event);
          if (event.type === 'biome') this.react(event);
          if (event.type === 'runStart') for (const system of this.systems) system.onEvent?.(event, this.core.state);
        }
        if(this.training)this.index?.remember();
      }
      if (this.core.state.tick >= restore.ticks) {
        if (this.core.state.phase !== 'playing' || (!this.training && restore.next())) throw Error('Invalid snapshot length');
        this.restoring = null;
        this.setOut();
        if (this.training) this.hud.set({ checkpointNote:'Rehearsal · unranked · restart to try the same moment again' });
        this.pause();
      }
    } catch {
      this.failedRestore();
    }
  }

  private keepCheckpoint(): void {
    if (!this.offline || this.restoring) return;
    const saved = saveCheckpoint(RULES, this.sim.state, this.sim.snapshotTape(),this.slot);
    this.hud.set({ checkpointNote: saved ? 'Saving…' : 'Unable to save checkpoint' });
    if (saved) void flushed().then(ok => {
      if (this.offline && !this.disposed) this.hud.set({ checkpointNote: ok ? 'Offline checkpoint saved' : 'Unable to save checkpoint' });
    });
  }

  private ghost?: { run:Entry; sim:ReturnType<typeof createSim>; next:()=>boolean; finished:boolean };
  raceGhost(run:Entry) {
    if(!this.ctx || this.lost || !run.tape || !compatible(run.rules,RULES))return;
    const sim=createSim();
    try {
      const next=openTape(sim,Uint8Array.from(atob(run.tape),c=>c.charCodeAt(0)),run.seed);
      this.closeSettings();
      this.clearUp();
      this.presented.clear();
      this.toBeat=null;
      this.training=new PracticeStats();
      const {biome,arms,player}=sim.state;
      this.sim.startRun({biome,arms,seed:run.seed});
      this.sim.debug.setInvulnerable(false);
      this.ghost={sim,run,next,finished:false};
      this.env.ghost=player;
      this.setOut({biome,wave:1,blade:'standard',safe:false});
      this.announce('wave','Ghost Rival','Unranked · race your best recording');
    } catch { this.toTitle(); }
  }

  private advanceGhost(){
    const g=this.ghost!;
    if(g.finished)return;
    try {
      if(g.sim.state.tick>=g.run.ticks || !g.next()){
        g.finished=true;
        this.env.ghost=undefined;
      }
      g.sim.drainEvents();
    } catch { g.finished=true;this.env.ghost=undefined; }
  }

  watch(run: Entry): void {
    if (!this.ctx || this.lost || !compatible(run.rules,RULES) || !run.tape || this.hud.get().screen !== 'title') return;
    this.closeSettings();
    this.input.release();
    this.input.enabled = false;
    this.sim.toTitle();
    this.accumulator = this.hitstop = this.slowLeft = 0;
    try {
      this.playback = { run, rate: 1, goal: null, next: this.cursor(run) };
      this.hud.set({ screen: 'replay', banner: null });
      this.syncViewer();
    } catch { this.toTitle(); }
  }

  private cursor(run: Entry) {
    this.index=new ReplayIndex(this.core,Uint8Array.from(atob(run.tape!),c=>c.charCodeAt(0)),run.seed);
    return this.index.next;
  }

  private refreshSeek(){
    const {state}=this.core;
    const restored=this.core.drainEvents();
    if(!restored.length)restored.push({type:'runStart'},{type:'biome',biome:state.biome,omen:state.omen?.id??null,x:state.player.x,z:state.player.z,passage:false});
    for(const event of restored){
      if(event.type==='biome')this.react(event);
      if(this.training && !state.tick)this.ledger.onEvent(event);
      for(const system of this.systems)system.onEvent?.(event,state);
    }
  }

  private syncViewer(): void {
    const p = this.playback;
    if (p) this.hud.set({ replay: { marks:this.index?.marks??[], tick: this.core.state.tick, length: p.run.ticks, rate: p.rate, seeking: p.goal !== null } });
  }

  speed(rate: number): void {
    const p = this.playback;
    if (!p) return;
    if (rate && this.core.state.tick >= p.run.ticks && p.goal === null) this.seek(0);
    p.rate = rate;
    this.syncViewer();
  }

  seek(tick: number): void {
    if (this.playback) this.playback.goal = Math.max(0, Math.min(this.playback.run.ticks, Math.floor(tick)));
  }

  private advanceViewer(dt: number): number {
    const p = this.playback!;
    let played = 0;
    try {
      if (p.goal !== null) {
        const until = performance.now() + 5;
        if(this.index?.seek(p.goal))this.refreshSeek();
        while (this.core.state.tick < p.goal && performance.now() < until && !this.held) {
          if (!p.next()) throw Error('Truncated tape');
          this.index?.remember();
          const events=this.core.drainEvents();
          this.index?.events(events);
          for (const event of events) if (event.type === 'biome') this.react(event);
        }
        if (this.core.state.tick >= p.goal) p.goal = null;
        this.accumulator = 0;
      } else {
        this.accumulator += dt * p.rate;
        while (this.accumulator >= TICK && played < MAX_STEPS && !this.held) {
          if (this.core.state.tick >= p.run.ticks || !p.next()) {
            p.rate = this.accumulator = 0;
            break;
          }
          this.accumulator -= TICK;
          this.captureStep();
          this.index?.remember();
          played++;
        }
      }
      if (played || p.goal !== null || this.hud.get().replay?.tick !== this.core.state.tick || this.hud.get().replay?.rate !== p.rate || this.hud.get().replay?.seeking) this.syncViewer();
    } catch { this.toTitle(); }
    return played;
  }

  showSandbox(open: boolean): void {
    if (this.hud.get().screen === 'title') this.hud.set({ sandboxOpen: open });
  }

  practice(options: Practice): void {
    if (!this.ctx || this.lost) return;
    const profile = options.school && schoolEnabled() ? readSchool() : null;
    if (options.school && !profile) return;
    this.clearUp();
    this.toBeat = null;
    this.presented.clear();
    this.training = new PracticeStats();
    this.profiler.reset();
    this.meter.restart();
    this.meter.timing = !!options.diagnostics || this.hud.get().debug;
    if (profile) {
      this.sim.startRun({seed: options.seed ?? 321, biome: options.biome, arms: this.hud.get().arms});
      this.sim.debug.school(profile.presets[profile.active], profile.effects);
      // Show the new equipment on the first drawn frame, even after a throttled title.
      this.hudTimer = 0;
    } else rehearse(this.sim, options);
    this.hud.set({stance:this.sim.state.stance,benchNote:undefined});
    this.setOut(options);
    if (profile) this.announce('wave','Kiếm Đường','Unranked · slash just after a dash to finish');
    if(options.benchmark){
      this.sim.state.player.autoSlash=false;
      this.announce('wave','Device benchmark','Automatic · 1,800 ticks · Pause for results');
    }
  }

  again(): void {
    if(this.ghost){this.raceGhost(this.ghost.run);return;}
    if (this.hud.get().drill) { this.rewind(this.hud.get().drill); return; }
    if (this.offline) { this.localRun(false,false,this.slot); return; }
    const { practice } = this.hud.get();
    if (practice) this.practice(practice);
    else if (this.hud.get().onTrial) this.startDaily();
    else this.start();
  }

  changeStance() {
    const s=this.sim.state;
    if (!s.stance || !this.training || !this.hud.get().practice?.arts || this.paused || this.held) return;
    if (s.player.action!=='idle' && s.player.action!=='run') return;
    s.stance=s.stance==='Guard'?'Edge':'Guard';
    this.hud.set({stance:s.stance});
  }

  startRush(mode:Mutator='classic'): void {
    if (!this.ctx || this.lost) return;
    this.clearUp();
    this.toBeat = null;
    this.presented.clear();
    this.enterGate(newRush(mode));
  }

  nextGate(path:0|1=0): void {
    const { rush, screen, verdict } = this.hud.get();
    if (this.lost || !rush || screen !== 'verdict' || !verdict?.marks.won ||
        rush.splits.length !== rush.gate+1 || rush.gate+1 >= (rush.route ? seasons.length : GATES.length)) return;
    if(rush.route) {
      const hp=path===0 ? Math.min(1,rush.hp+.35) : rush.hp;
      this.enterGate({...rush,hp,route:[...rush.route,path],gate:rush.gate+1});
    } else this.enterGate({...rush, gate:rush.gate+1});
  }

  private enterGate(rush: Rush) {
    this.accumulator = 0;
    this.stillness.hearsay = false;
    const {gate,route}=rush;
    this.sim.setBiome(route ? seasons[gate] : 'spring');
    this.sim.startDuel(route ? routes[gate][route[gate-1]??0] : GATES[gate],(route?8100:7100)+gate);
    if(route) route.forEach((path,i)=>{if(path===1)this.sim.debug.bless(gifts[i]);});
    const { player } = this.sim.state;
    if (rush.mode==='glass') {
      player.maxHp = Math.ceil(player.maxHp * .5);
      this.sim.debug.glass();
    }
    player.hp = Math.min(player.maxHp, Math.ceil(rush.hp * player.maxHp - 1e-8));
    this.hud.set({rush});
    this.setOut();
  }

  /** Calls a foe out of the book. */
  duel(kind: EnemyKind): void {
    if (!this.ctx || this.lost) return;
    this.clearUp();
    this.stillness.hearsay = false;
    // Whoever tries the same one again has seen how it comes.
    if (this.sim.state.duel?.kind !== kind) this.presented.clear();
    this.sim.startDuel(kind, Math.floor(Math.random() * 2 ** 31));
    this.setOut();
    if (!isBoss({ kind })) this.announce('duel', DUEL.name, `${count(DUEL.foes[kind].count)} at once, against the clock`);
  }

  /** Back to the page he was called from. */
  leaveDuel(): void {
    const { duel } = this.sim.state;
    if (this.lost || !duel) return;
    this.toTitle();
    this.hud.set({ page: { sort: 'foe', kind: duel.kind } });
    this.openRecord();
  }

  /** Before the next run or duel. The tape begins with how he strikes, so that has to be settled first. */
  private clearUp(): void {
    this.endRun();
    this.offline = false;
    this.index=undefined;
    this.defeat = null;
    this.hud.set({ rush:null, drill:0, rewindReady:false, offline: false, checkpointNote: '' });
    if (this.settings.masterySilks) this.env.silkHits = journal().mastery;
    this.lesson = new Lesson();
    this.runParries = 0;
    this.gains = blankMastery();
    this.training = null;
    this.ghost=undefined;
    this.env.ghost=undefined;
    this.hud.set({rivalDelta:undefined});
    this.sim.state.player.autoSlash = this.settings.autoSlash;
    this.turnsAuto = false;
  }

  /** Whatever it is that begins, he begins it fresh. */
  private setOut(practice: Practice | null = null): void {
    void enterLandscape();
    this.paused = false;
    this.hitstop = 0;
    this.feeling.clear();
    this.told.clear();
    this.dashes = this.claws = this.volleys = this.trials = 0;
    this.slowLeft = 0;
    this.input.release();
    this.input.enabled = true;
    this.verdictLeft = 0;
    this.go(() => this.way.leave());
    this.hud.set({ screen: 'playing', sandboxOpen: false, practice, schoolResult: undefined, sample: null, banner: null, ladderOpen: false, settingsOpen: false, duel: this.sim.state.duel?.kind ?? null, onTrial: isDaily(this.sim.state.seed), duelTime: 0, verdict: null, entrance: false });
    this.tellKeys();
  }

  /** Once, whoever has played before hears which keys are no longer where they were. */
  private tellKeys(): void {
    if (!flags.keys || (!this.hud.get().pad && matchMedia('(pointer: coarse)').matches)) return;
    const news = tidings(t, this.hud.get().best !== null);
    if (news) this.announce('keys', t(this.hud.get().pad ? 'keys.changedPad' : 'keys.changed'), news);
  }

  pause(): void {
    if (this.playback) { this.speed(0); return; }
    if (this.paused || this.lost || this.hud.get().screen !== 'playing' || this.sim.state.phase !== 'playing' || !this.ctx) return;
    this.paused = true;
    this.keepCheckpoint();
    // The tab may be closed from here.
    writeSouls(this.hud.get().souls);
    this.saveBest();
    this.input.release();
    this.input.enabled = false;
    this.training?.interrupt();
    this.hud.set({ screen: 'paused', sample: this.training?.summary() ?? null,
      schoolResult: this.sim.state.school ? schoolResult(this.sim.state) : undefined });
  }

  private get painting(): boolean {
    return this.hud.get().screen === 'picture';
  }

  openPicture(): void {
    this.pause();
    const { screen } = this.hud.get();
    if (this.lost || screen !== 'paused' || this.hud.get().settingsOpen) return;
    this.rig.roam(true);
    this.post.setPainting(this.env.uniforms.uNoise.value);
    Flinch.share = FLINCH;
    this.hud.set({ screen: 'picture' });
  }

  closePicture(): void {
    if (!this.painting) return;
    this.rig.roam(false);
    this.post.setPainting(null);
    Flinch.share = 1;
    this.training?.interrupt();
    this.hud.set({ screen: 'paused', sample: this.training?.summary() ?? null,
      schoolResult: this.sim.state.school ? schoolResult(this.sim.state) : undefined });
  }

  setPaint(style: PaintStyle): void {
    this.hud.set({ paint: style });
  }

  driftPicture(right: number, up: number): void {
    this.rig.drift(right, up);
  }

  takePicture(): HTMLCanvasElement | null {
    if (this.lost || !this.painting) return null;
    const { width, height } = this.renderer.domElement;
    const copy = document.createElement('canvas');
    const wanted = Math.min(PICTURE.longest / Math.max(width, height), Math.sqrt(PICTURE.pixels / (width * height)));
    try {
      this.finer = Math.max(1, wanted);
      this.applySize();
      this.frame(0);
      const canvas = this.renderer.domElement;
      copy.width = canvas.width;
      copy.height = canvas.height;
      // The browser clears the canvas as soon as this task is over.
      copy.getContext('2d')?.drawImage(canvas, 0, 0);
    } finally {
      this.finer = 1;
      this.applySize();
      this.frame(0);
    }
    return copy;
  }

  resume(): void {
    if (!this.paused || this.lost || this.painting) return;
    this.go(() => this.way.leave());
    this.paused = false;
    this.input.enabled = true;
    this.hud.set({ screen: 'playing' });
  }

  toTitle(): void {
    if (this.lost) return;
    leaveLandscape();
    this.closePicture();
    this.endRun();
    this.playback = this.restoring = null;
    this.offline = false;
    this.index=undefined;
    this.defeat = null;
    this.hud.set({ rush:null, drill:0, rewindReady:false, replay: null, offline: false, checkpointNote: '' });
    this.paused = false;
    this.input.release();
    this.input.enabled = false;
    this.verdictLeft = 0;
    this.sim.toTitle();
    this.meter.timing = this.hud.get().debug;
    this.training = null;
    this.ghost=undefined;
    this.env.ghost=undefined;
    this.hud.set({rivalDelta:undefined});
    this.go(() => this.way.leave());
    this.hud.set({ screen: 'title', sample: null, practice: null, sandboxOpen: false, banner: null, ladderOpen: false, settingsOpen: false, duel: null });
  }

  setBiome(biome: BiomeId): void {
    if (!this.playback && !this.restoring) this.sim.setBiome(biome);
  }

  openSettings(): void {
    if (flags.hub) this.go(() => this.way.show('settings'));
    else this.hud.set({ settingsOpen: true });
  }

  closeSettings(): void {
    if (!flags.hub) this.hud.set({ settingsOpen: false });
    // Whoever came straight from the fight has no pause to go back to.
    else if (this.straight && this.way.trail.length === 1) this.resume();
    else this.go(() => this.way.back());
  }

  enterGroup(group: PageGroup): void {
    this.go(() => this.way.enter(group));
  }

  /** From the fight to the page that he had open last, and from there in one step back to the fight. */
  private openLast(): void {
    if (!flags.hub) return;
    this.pause();
    if (!this.paused) return;
    this.go(() => this.way.again('character'));
    this.straight = true;
  }

  /** Its key goes straight to a group, and a second time back to where he was. */
  private openGroup(group: PageGroup): void {
    if (!flags.hub) return;
    const { trail } = this.way;
    if (trail.length && groupAt(towerBook, trail) === group) return this.closeSettings();
    const { paused } = this,
      first = !trail.length;
    if (first) this.pause();
    // There is nothing to pause: he is not in a fight.
    if (first && !this.paused) return;
    this.enterGroup(group);
    if (first && !paused) this.straight = true;
  }

  private go(step: () => void): void {
    step();
    const { trail } = this.way;
    if (!trail.length) this.straight = false;
    this.hud.set({ trail, settingsOpen: trail.length > 0 });
  }

  set(patch: Chosen): void {
    this.chosen = { ...this.chosen, ...patch };
    writeChosen(this.chosen);
    this.applySettings();
  }

  resetSettings(): void {
    this.chosen = {};
    writeChosen(this.chosen);
    this.applySettings();
  }

  /** Hands on what the settings come to, to all who go by them. */
  private applySettings(): void {
    const before = this.settings;
    const settings = settingsOf(this.chosen, { quality: this.fitting, calm: this.motion.matches });
    this.settings = settings;
    this.rig.shakeScale = SHARE[settings.shake];
    this.rig.looks = settings.looks;
    this.env.glareScale = SHARE[settings.flashes];
    setWarning(settings.warning);
    // Without its dictionary the game stays in the language it has.
    speak(settings.language).catch(() => undefined);
    this.post.feedback.yellow = settings.warning === 'yellow';
    if (settings.sound !== 'off') this.audible = settings.sound;
    if (settings.sound !== this.sound.level) this.sound.setLevel(settings.sound);
    this.sound.setOutput(settings.output);
    this.input.precise = settings.precise;
    this.rig.focusTarget = settings.focusTarget;
    this.env.temporal = settings.temporal;
    this.env.distantLod = settings.distantLod;
    this.env.inkFlow = settings.inkFlow;
    this.env.weather = settings.weather;
    this.env.iceLut = settings.iceLut;
    this.env.staticShadows = settings.staticShadows;
    this.env.adaptiveMirror = settings.adaptive;
    this.env.silkHits = settings.masterySilks ? journal().mastery : null;
    this.env.finisher = settings.finisher && !this.motion.matches && settings.flashes !== 'off';
    this.env.patterns = settings.patterns;
    this.env.accents = settings.accents;
    this.sound.setVolumes(settings.music / 100, settings.effects / 100);
    if (settings.quality !== before.quality || settings.adaptive !== before.adaptive || settings.targetFps!==before.targetFps) {
      this.governor.reset(stepsOf(settings.quality));
      this.tune();
      this.resized = true;
    }
    if (settings.keys !== before.keys || settings.binds !== before.binds) this.input.bind(keymapOf(settings, TOWER));
    if (settings.autoSlash !== before.autoSlash) this.turnsAuto = this.sim.state.player.autoSlash !== settings.autoSlash;
    this.hud.set({ settings });
  }

  /** Hands on what the level comes to on this screen, less what the governor has given up. */
  private tune(): void {
    const { ctx, governor, post } = this;
    const settings = settingsFor(this.settings.quality, window.devicePixelRatio, governor.given);
    // Before the first frame there is nobody to tell but the pipeline.
    if (ctx && (Object.keys(settings) as (keyof typeof settings)[]).every((key) => settings[key] === ctx.quality[key])) return;
    post.setQuality(settings);
    this.meter.restart();
    if (!ctx) return;
    ctx.quality = settings;
    for (const system of this.systems) system.setQuality?.(settings);
  }

  setArms(arms: ArmsId): void {
    writeArms(arms);
    this.hud.set({ arms });
  }

  /** Silence, and back to the level before it. */
  toggleSound(): void {
    this.set({ sound: this.settings.sound === 'off' ? this.audible : 'off' });
  }

  toggleAuto(): void {
    this.input.press('toggleAuto');
  }

  changeFormation(): void {
    this.input.press('formation');
  }

  callSwords(): void {
    this.input.press('myriad');
  }

  sign(name: string): void {
    if (!this.training) void this.ladder.sign(name);
  }

  openRecord(): void {
    if (this.lost || this.sim.state.phase !== 'title') return;
    this.input.release();
    this.readPage(this.hud.get().page);
    this.hud.set({ screen: 'record' });
  }

  readPage(page: Exhibit): void {
    this.rig.face();
    this.turnTo(page, false);
  }

  perform(on: boolean): void {
    this.turnTo(this.hud.get().page, on);
  }

  closeRecord(): void {
    if (this.sim.state.phase === 'gallery') this.toTitle();
  }

  turnPage(yaw: number, pitch: number): void {
    this.rig.turn(yaw, pitch);
  }

  approachPage(factor: number): void {
    this.rig.approach(factor);
  }

  private turnTo(page: Exhibit, acting: boolean): void {
    if (this.lost || !this.ctx) return;
    const known = isKnown(this.hud.get().souls, page);
    this.stillness.hearsay = !known;
    this.hitstop = 0;
    this.sim.show(page, acting && known);
    this.hud.set({ page, acting: this.sim.state.gallery.acting });
  }

  openLadder(span: Span, from?: number | 'me'): void {
    this.hud.set({ ladderOpen: true });
    void this.ladder.load(span, from);
  }

  extendLadder(where: 'before' | 'after'): void {
    void this.ladder.extend(where);
  }

  closeLadder(): void {
    this.hud.set({ ladderOpen: false });
    this.putAway();
  }

  rename(name: string): void {
    void this.ladder.rename(name);
  }

  makeCode(): void {
    void this.ladder.makeCode();
  }

  useCode(code: string): void {
    void this.ladder.useCode(code);
  }

  leaveLadder(): void {
    void this.ladder.leave();
  }

  putAway(): void {
    this.ladder.putAway();
  }

  toggleDebug(): void {
    const debug = !this.hud.get().debug;
    this.env.drawVolumes = debug;
    this.meter.timing = debug;
    this.hud.set({ debug, fight: debug ? this.observe() : null });
  }

  pin(index: number, label: HTMLElement | null): void {
    this.labels[index] = label;
    if (label) this.placeLabel(index);
  }

  /** Where the lotuses stand, by number. The black one keeps its place while its label fades. */
  private placesOf({ lotuses, oath }: OfferState): readonly { x: number; z: number }[] {
    const places: { x: number; z: number }[] = [...lotuses];
    places[PLEDGE] = oath ?? this.lotuses[PLEDGE];
    return places;
  }

  /** Straight to the element: this happens every frame. Shares of its own size, which is that of the screen. */
  private placeLabel(index: number): void {
    const lotus = this.lotuses[index];
    const label = this.labels[index];
    if (!lotus || !label) return;
    // That of the black one stands beside it, clear of the ronin.
    const { x, y } = this.spot.set(lotus.x, index === PLEDGE ? SIGN_HEIGHT : LABEL_HEIGHT, lotus.z).project(this.camera);
    const left = MathUtils.clamp(x * 50 + 50, 8, 92);
    const top = MathUtils.clamp(50 - y * 50, 20, 78);
    if (index === PLEDGE) label.dataset.side = left < 50 ? 'left' : 'right';
    label.style.transform = `translate(${left.toFixed(3)}%, ${top.toFixed(3)}%)`;
  }

  // --- Frame loop ------------------------------------------------------------

  private readonly tick = (now: number): void => {
    if (!this.framesEnabled || document.hidden) return;
    this.raf = requestAnimationFrame(this.tick);
    // Whoever walks through a menu with a gamepad is heard at once, however seldom it is drawn.
    this.input.poll(Math.min(0.1, Math.max(0, (now - this.polled) / 1000)));
    this.polled = now;
    const waits = this.paused && !this.painting;
    const fresh = this.resized || window.devicePixelRatio !== this.screenRatio;
    // A little early rather than a frame of the screen too late.
    if (waits && !fresh && now - this.last < PAUSED_FRAME - 4) return;
    const elapsed = Math.max(0, (now - this.last) / 1000);
    const dt = Math.min(0.1, elapsed);
    if (!this.paused && !this.held && !this.hitstop) this.training?.discard(elapsed - dt);
    this.last = now;
    this.wall = elapsed;
    const measure = this.hud.get().debug || !!this.hud.get().practice?.diagnostics;
    if (measure !== this.profiling) {
      this.profiling = measure;
      this.profiler.enable(measure);
      if (measure) this.profiler.reset();
    }
    if (measure && !waits && !this.held) {
      this.profiler.frame(elapsed*1000);
      if (!this.hitstop) this.profiler.dropped += elapsed-dt;
    }
    const { given } = this.governor;
    if (this.adaptive && this.settings.adaptive && !this.paused && this.governor.update(dt, this.calm,this.settings.targetFps,this.cpuLimited)) this.resized = true;
    if (this.governor.given !== given) this.tune();
    // A window dragged to another screen changes its pixel ratio without changing size.
    if (fresh || this.resized) this.applySize();
    if (this.training) {
      if (!this.paused && !this.held && this.sim.state.phase === 'playing') this.training.frame(now);
      else this.training.interrupt();
    }
    const from = performance.now();
    this.updateStart=from;
    this.frame(dt);
    this.updateStart=0;
    this.perfBusy += performance.now() - from;
    const setup = this.hud.get().practice;
    if (setup?.benchmark && this.training && !this.paused && this.sim.state.tick>=1800 && !this.hud.get().benchNote) {
      const config=[setup.wave,this.settings.quality,this.settings.adaptive,this.settings.targetFps,
        this.settings.temporal,this.settings.distantLod,this.settings.staticShadows,this.settings.iceLut,
        this.settings.inkFlow,this.settings.weather,innerWidth,innerHeight,devicePixelRatio].join('/');
      const note=recordBench(config,this.training.summary(),import.meta.url.split('/').pop()!);
      this.hud.set({benchNote:note});
      this.pause();
    }
  };

  /** Nobody is about: a stutter would be neither seen nor felt. */
  private get calm(): boolean {
    const { enemies, phase, wave } = this.sim.state;
    return phase !== 'playing' || (enemies.length === 0 && (wave.phase === 'intermission' || wave.phase === 'cleared'));
  }

  private captureStep(): void {
    const events = this.sim.drainEvents(this.freeBatches.pop());
    const tick = this.sim.state.tick;
    stamp(events, tick);
    if(this.playback)this.index?.events(events);
    // Score now so an input on the next catch-up step can answer this warning.
    if (this.training) for (const event of events) {
      if (event.type === 'enemyWindup' && event.attack === this.hud.get().practice?.pattern) this.training.beginWindup(tick);
    }
    this.batches.push(events);
  }

  private frame(dt: number, drawn = true): void {
    if (!this.ctx) return;
    this.time += dt;
    this.hitstopRest = Math.max(0, this.hitstopRest - dt);

    let steps = 0;
    const { held } = this;
    if (held !== this.hud.get().awaits) this.hud.set({ awaits: held });
    if (held) this.accumulator = 0;
    if (this.restoring && !held) this.restoreSlice();
    else if (this.playback && !held) steps = this.advanceViewer(dt);
    else if (!this.paused && !this.frozen && !held) {
      this.halts.advance(dt);
      if (this.hitstop > 0) {
        this.halts.add('hitstop', Math.min(dt, this.hitstop));
        this.hitstop = Math.max(0, this.hitstop - dt);
      } else {
        this.slowLeft = Math.max(0, this.slowLeft - dt);
        this.accumulator += dt * (1 - 0.7 * MathUtils.smoothstep(this.slowLeft, 0, 0.5));
      }
      while (this.accumulator >= TICK && steps < MAX_STEPS && !this.held) {
        const input = this.nextInput();
        if (input.dash) this.training?.respond(this.sim.state.tick);
        this.training?.observe(this.sim.state.tick,this.sim.state.player,input.dash,input.slash);
        this.training?.coach(this.sim.state.tick, this.sim.state.player, input.slash);
        const start = this.profiling ? performance.now() : 0;
        this.sim.step(input);
        if(this.ghost)this.advanceGhost();
        if (this.profiling) this.profiler.add('simulation',performance.now()-start);
        this.captureStep();
        this.accumulator -= TICK;
        steps++;
        if(this.sim.state.tick===1800 && this.hud.get().practice?.benchmark){
          this.accumulator=0;
          break;
        }
      }
      // Too slow to keep up: drop the backlog rather than spiral.
      if (steps === MAX_STEPS) {
        this.training?.discard(this.accumulator);
        if(this.profiling) this.profiler.dropped += this.accumulator;
        this.accumulator = 0;
      }
      if (this.verdictLeft > 0) {
        this.verdictLeft -= dt;
        if (this.verdictLeft <= 0) this.settle(this.won);
      }
    }
    const { state } = this.sim;
    const { still } = state;
    const simDt = steps * TICK;
    const alpha = Math.min(1, this.accumulator / TICK);
    const foeAlpha = (still.since + alpha) / still.span;
    const foeNow = still.clock - (1 - foeAlpha) * TICK;
    const frame = this.frameInfo;
    frame.dt = dt;
    frame.simDt = simDt;
    frame.time = this.time;
    frame.alpha = alpha;
    frame.foeAlpha = foeAlpha;
    frame.foeDt = Math.max(0, foeNow - this.foeNow);
    this.foeNow = foeNow;

    this.ledger.advance(simDt);
    this.feeling.advance(simDt);
    this.sight.look(this.camera, this.anchors.root, this.renderer.getSize(this.size), this.ctx.panels);
    if (!steps) this.captureStep();
    let batch = 0;
    for (const events of this.batches) {
      const delay = cueDelay(batch++, this.batches.length);
      for (const event of events) {
        if (event.type === 'waveStart' && this.offline) this.keepCheckpoint();
        if (event.type === 'lastStroke' && this.env.finisher) this.inkLeft = 0.5;
        if (event.type === 'runStart' || event.type === 'biome') this.inkLeft = 0;
        if (this.playback) {
          if (event.type === 'biome') this.react(event);
          this.sound.onEvent(event, state, false, delay);
          for (const system of this.systems) system.onEvent?.(event, state);
          continue;
        }
        const unseen = event.type === 'enemyWindup' && !this.rig.presenting && this.sight.isBeyond(event.x, 1, event.z);
        if (unseen) this.explain('beyond', 'Sát Khí', 'An arrow at the edge: a blow is coming from there');
        if (event.type === 'parry') {
          if (this.training) this.training.parries++;
          else if (!this.offline && !state.duel) this.runParries++;
        }
        this.ledger.onEvent(event);
        this.react(event);
        this.lesson.observe(event);
        this.remember(event);
        this.sound.onEvent(event, state, unseen, delay);
        for (const system of this.systems) system.onEvent?.(event, state);
      }
      // Consumers may retain an event. Only recycle the container after the last subscriber.
      events.length = 0;
      this.freeBatches.push(events);
    }
    this.batches.length = 0;
    const jolt = this.rig.takeJolt();
    if (jolt >= FELT && this.settings.rumble) this.input.rumble(jolt);
    this.sound.setPaused(this.paused);
    this.sound.update(state);
    this.stillness.update(dt, simDt, state);
    this.env.update(dt, this.stillness.pace);
    for (const system of this.systems) {
      const start = this.profiling && !this.paused ? performance.now() : 0;
      system.update(frame, state);
      if (start) this.profiler.add(system.name,performance.now()-start);
    }
    this.rig.update(frame, state, this.anchors);
    if (this.hud.get().entrance && !this.rig.presenting) this.hud.set({ entrance: false });
    if (state.offer) this.lotuses = this.placesOf(state.offer);
    for (let i = 0; i < this.labels.length; i++) this.placeLabel(i);
    this.stillness.show(this.post.feedback, this.camera, this.settings.looks ? 1 : 0.15);

    const { feedback } = this.post;
    if (this.inkLeft > 0 && this.env.finisher && state.phase === 'playing') {
      this.inkLeft = Math.max(0, this.inkLeft - dt);
      feedback.ink = Math.max(feedback.ink, SHARE[this.settings.flashes] * 0.7 * Math.sin(this.inkLeft * Math.PI * 2));
    }
    feedback.hurt = Math.max(0, feedback.hurt - dt * 1.8);
    const hp = state.player.hp / state.player.maxHp;
    const drain = state.phase === 'dead' ? 0.75 : state.phase === 'playing' && hp < 0.3 ? (0.3 - hp) * 1.4 : 0;
    feedback.drain += (drain - feedback.drain) * Math.min(1, dt * 3);

    if (!drawn) return;
    if(this.updateStart) this.cpuUpdateMs+=(performance.now()-this.updateStart-this.cpuUpdateMs)*0.08;
    this.meter.startFrame();
    for (const system of this.systems) system.beforeRender?.(frame);
    if (this.painting) for (const name of NOT_PAINTED) this.scene.getObjectByName(name)!.visible = false;
    // While the camera is elsewhere its edge says nothing about him.
    else if (this.rig.presenting) this.scene.getObjectByName('vfx.beyond')!.visible = false;
    const weather=this.env.weather && !this.motion.matches && this.settings.flashes!=='off' && state.phase==='playing';
    const lord=weather && state.boss ? state.enemies.find(e=>e.id===state.boss!.enemyId) : undefined;
    this.post.weather(lord?.kind,state.boss?.phase??0,dt,weather);
    this.post.render(this.scene, this.camera, this.env.palette, this.time, this.painting ? this.hud.get().paint : 'plain', this.rig.reach);

    this.publish(this.wall || dt);
    this.wall = 0;
  }

  /** Announcements, and what the camera and the picture make of an event. How it feels is up to `feel.ts`; the systems handle everything else. */
  private react(event: GameEvent): void {
    const { rig } = this;
    const feel = this.feeling.of(event);
    if (feel) this.feel(feel);
    switch (event.type) {
      case 'parry':
        if (event.chain) this.announce('phase', 'Phản Kiếm Liên Hoàn', event.chain === 3 ? 'Double counter!' : event.chain + '/3 · Parry again within 4s');
        break;
      case 'counter':
        this.explain('counter', COUNTERS[event.family].name, COUNTERS[event.family].rule);
        break;
      case 'awaken':
        this.explain('relic', RELICS[event.family].name, RELICS[event.family].rule);
        break;
      case 'bladeReturn':
        this.explain('formation', 'Kiếm Trận', 'Your blades know three formations');
        break;
      case 'formation': {
        const { name, rule } = FORMATIONS[event.formation];
        // Whoever has found them needs no telling.
        this.told.add('Kiếm Trận');
        this.announce('formation', name, rule);
        break;
      }
      case 'autoSlash':
        // The key and the button in the corner of the fight set it as well.
        if (event.enabled !== this.settings.autoSlash) this.set({ autoSlash: event.enabled });
        break;
      case 'toll':
        if (!event.full) break;
        this.explain('toll', TOLL.name, 'All who hear it reel, and leave one more soul');
        this.stillness.begin(event.x, event.z);
        break;
      case 'bambooCut':
        if (event.by === 'foe') this.explain('grove', GROVE.breaks.name, 'What a foe breaks falls on friend and foe: mind the glowing strip');
        break;
      case 'bambooSpring':
        this.explain('grove', GROVE.spring.name, 'Dash past a stalk, and you may dash again at once');
        break;
      case 'ferryCome':
        this.explain('ferry', FERRY.name, 'Cut its soul lanterns down before it is gone');
        break;
      case 'poleLift':
        this.explain('ferry', FERRY.pole.name, 'His pole comes up inside the red ring: step out of it');
        break;
      case 'lampCut':
        if (event.left === 0) this.explain('ferry', FERRY.freed.name, 'The ferryman bows, and some of your life comes back');
        break;
      case 'iceBreak':
        this.explain('ice', ICE.name, 'The hole freezes over again, with whoever stands in it');
        break;
      case 'iced':
        this.explain('ice', ICE.frost.name, 'Fell it while it is sealed in: it bursts over the others');
        break;
      case 'windRise':
        this.explain('wind', WIND.name, 'With the wind at your back you dash and throw further');
        break;
      case 'whirl':
        this.explain('wind', WIND.whirl.name, 'Cut a whirl of leaves, or dash through it: off it goes');
        break;
      case 'chilled':
        this.explain('ice', ICE.chill.name, 'The ice has you by the feet: dash to break loose');
        break;
      case 'armyCome':
        this.explain('army', ARMY.name, 'They tread on friend and foe: keep out of their way');
        break;
      case 'gongLift':
        this.explain('army', ARMY.gong.name, 'When it sounds, stand still: only your swords may fly');
        break;
      case 'gongSound':
        this.stillness.begin(event.x, event.z, 0.7);
        break;
      case 'armyRoused':
        this.explain('army', ARMY.spear.name, 'They have seen you move: step out of every red ring');
        break;
      case 'armyBow':
        this.explain('army', ARMY.honours.name, 'You never stirred: the general bows, your sword intent grows');
        break;
      case 'wheelReady':
        this.explain('wheel', WHEEL.name, 'Fervor can turn the blades into a wheel');
        break;
      case 'enemySpawn':
        if (event.trait) this.explain('elite', ...ELITES[event.trait]);
        else if (event.kind === 'kasa') this.explain('elite', RUSH.name, 'Lure it into a stone lantern, and it reels');
        else if (event.kind === 'toad') this.explain('elite', TOAD.name, 'It swallows loose souls. Fell it, and they come back');
        else if (event.kind === 'spider') this.explain('elite', SPIDER.name, 'A breaker flies over her webs, and cracks her shell');
        else if (event.kind === 'gate') this.explain('elite', GATE.name, 'Strike when its doors open, or smash them in');
        break;
      case 'snared':
        this.explain('elite', SPIDER.web.name, 'Slash the web, and the blades it holds fly at the spider');
        break;
      case 'seized':
        this.explain('elite', MADA.name, 'It has you by the legs: dash to tear free');
        break;
      case 'drain':
        this.post.feedback.hurt = Math.max(this.post.feedback.hurt, 0.5);
        break;
      case 'dredge':
        this.explain('counter', 'Phá Sơn', 'A breaker on the water throws ghosts out of it');
        break;
      case 'collide':
        if (event.otherId) this.explain('counter', TRUNG_LANG.name, TRUNG_LANG.rule);
        break;
      case 'enemyWindup':
        if (event.attack === 'claw' && ++this.claws === 5) this.explain('turned', PARRY.name, 'Slash as the ring closes, and the blow turns aside');
        break;
      case 'edgeFull':
        this.explain('edge', CRESCENT.name, 'The katana is full of souls: its third cut lets them fly');
        break;
      case 'slash':
        if (!event.drawn) {
          if (event.form !== 'fall') this.explain('iaido', TAM_THUC.name, TAM_THUC.rule);
          break;
        }
        this.explain('iaido', IAIDO.name, 'Stand still, out of reach, and your next cut is drawn');
        break;
      case 'boltTurned':
        this.explain('turned', DIPPER.name, 'Slash as fire reaches you, and it flies back');
        break;
      case 'still':
        this.stillness.begin(event.x, event.z);
        this.explain('still', STILL.name, 'A dodge at the last moment stills the pond');
        break;
      case 'intentReady':
        this.explain('myriad', INTENT.name, 'Your sword intent is full: call the ten thousand swords');
        break;
      case 'myriad':
        this.stillness.begin(event.x, event.z);
        this.announce('myriad', MYRIAD.name, MYRIAD.meaning);
        break;
      case 'volleyLaunch':
        if (event.count >= 2 && ++this.volleys === 4) this.explain('point', POINT.name, 'Hold the volley: every blade gets a foe of its own');
        break;
      case 'mark':
        // He knows.
        this.told.add(POINT.name);
        break;
      case 'dash':
        // Told once he has the hang of dashing, and only if he has not found out by himself.
        if (++this.dashes === 3) this.explain('ride', RIDE.name, 'Hold the dash: step on to a blade and ride it');
        break;
      case 'rideStart':
        this.told.add(RIDE.name);
        break;
      case 'craneCome':
        this.announce('crane', CRANE.name, 'A spirit crane has come to watch your back');
        break;
      case 'issen': {
        const lord = this.sim.state.enemies.find(({ id, kneels }) => kneels > 0 && event.enemyIds.includes(id));
        if (!lord) break;
        this.slowLeft = 1.5;
        if (rig.conclude(lord, event.toX, event.toZ)) this.hud.set({ entrance: true, banner: null });
        break;
      }
      case 'kneel':
        this.stillness.begin(event.x, event.z);
        this.explain('last', LAST.name, 'Its strength is spent: dash through it, once more');
        break;
      case 'lastStroke':
        this.stillness.soak(0.2);
        break;
      case 'guardRise':
        this.explain('guard', GUARD[event.kind].name, GUARD[event.kind].meaning);
        break;
      case 'playerHit':
        if (this.training) this.training.hits++;
        this.post.feedback.hurt = 1;
        break;
      case 'playerDeath':
        this.input.enabled = false;
        this.endRun();
        if (this.sim.state.duel) this.settle(null);
        else this.hud.set({ screen: 'dead', sample: this.training?.summary() ?? null, banner: null, downfall: this.ledger.downfall });
        break;
      case 'duelWon':
        writeSouls(this.hud.get().souls);
        this.verdictLeft = isBoss(event) ? VERDICT.boss : VERDICT.others;
        this.input.enabled = false;
        this.won = { unscathed: event.unscathed };
        break;
      case 'waveStart':
        if (!event.boss) this.announce('wave', `Wave ${event.number}`, this.toBeat && event.number === this.toBeat.wave + 1 ? 'Farther than ever before' : this.setting);
        break;
      case 'waveClear':
        // Heaven has the first word.
        if (!this.sim.state.ordeal) this.explain('temper', TEMPER.name, 'Every wave you survive makes you stronger');
        // The end of a boss has a picture of its own.
        if (!isBossWave(event.number)) this.linger();
        break;
      case 'bossSpawn':
        this.present(event.enemyId);
        this.announce(rig.presenting ? 'entrance' : 'boss', event.name, event.epithet);
        break;
      case 'mazeRise':
        this.explain('phase', FOX.art.name, 'Strike the one the pond reflects');
        break;
      case 'shadeCut':
        this.explain('counter', 'Ảo Ảnh', 'Only a shadow, and it bursts: get out of the ring');
        break;
      case 'foxFound':
        this.explain('counter', 'Phá Mê', 'Found: a tail goes out, and she lies open');
        break;
      case 'bossPhase':
        if (this.sim.state.rival) this.announce('phase', 'It remembers everything', 'Its shadows strike with it');
        else if (this.sim.state.dragon) this.announce('phase', 'The flood obeys it', 'Look for the gap in every wall of water');
        else if (this.sim.state.giant) this.announce('phase', 'The graves open', 'Run for the gap before the bones close');
        else if (this.sim.state.fox) this.announce('phase', 'The mask comes off', 'More of her in the mist, and still one reflection');
        else this.announce('phase', 'The lantern burns red', 'Its strikes come faster');
        break;
      case 'zoneClear': {
        const omen = omenOf(this.sim.state.seed, event.number + 1);
        this.announce('zone', `Wave ${event.number} conquered`, `${BIOME_NAMES[event.nextBiome].meaning} awaits${omen ? ` ${OMENS[omen].awaits}` : ''}`);
        this.saveBest();
        break;
      }
      case 'ordeal':
        this.announce('ordeal', ORDEAL.name, this.trials++ === 0 ? 'Heaven tries you. Dash clear, or slash as it falls' : `${event.bolts} bolts for ${rankAt(event.rank).name}`);
        break;
      case 'boltCaught':
        this.explain('counter', LEVIN.name, 'Your blades hold the bolt: their next blows are thunder');
        break;
      case 'ordealPassed':
        if (event.flawless) this.announce('temper', 'Vượt Kiếp', event.caught === event.bolts ? 'You took every bolt: tempered once more' : 'Not a bolt has touched you: tempered once more');
        break;
      case 'offer':
        // The last word is the one that is read.
        if (event.oath) this.explain('oath', OATH.name, 'A black lotus gives and takes. You swear only once');
        else this.explain('offer', 'Three lotuses open', 'Stand in one to take its blessing');
        break;
      case 'sworn': {
        const { name, gives, takes } = OATHS[event.oath];
        this.announce('oath', name, `${gives}. ${takes}`);
        break;
      }
      case 'blessing': {
        const { name, first, again } = BLESSINGS[event.blessing];
        this.announce('blessing', event.level > 1 ? `${name} ${roman(event.level)}` : name, event.level > 1 ? again : first);
        break;
      }
      case 'bond': {
        const { name, effect } = BONDS[event.bond];
        this.announce('bond', name, effect);
        break;
      }
      case 'rankUp': {
        const { name, meaning } = rankAt(event.index);
        this.announce('rank', name, meaning);
        break;
      }
      case 'bladeGained':
        this.announce('blade', BLADES[event.archetype].name, `${BLADES[event.archetype].meaning} joins the fan`);
        break;
      case 'bladeMerged':
        // With a full fan and no pair to merge, souls raise a single blade, which then names itself as consumed.
        this.announce('merge', `${BLADES[event.archetype].name} ${roman(event.tier)}`, event.consumedId === event.bladeId ? 'Souls have tempered it' : 'Two blades became one');
        break;
      case 'biome':
        this.env.setBiome(event.biome, event.x, event.z, event.passage, event.omen);
        if (event.passage) rig.behold(BEHOLD);
        if (event.omen && event.omen !== this.hud.get().omen) this.announce('omen', OMENS[event.omen].name, OMENS[event.omen].rule);
        this.hud.set({ biome: event.biome, omen: event.omen });
        break;
      default:
        break;
    }
  }

  private feel({ shake, kick, stop, weight = 0, crawl = 0 }: Feel): void {
    if (shake) this.rig.shake(shake);
    if (kick) this.rig.kick(...kick);
    if (stop) this.freeze(stop, weight);
    if (this.settings.stops && this.settings.slowdown) this.slowLeft = Math.max(this.slowLeft, crawl);
  }

  /** Brief stop on heavy hits, rationed so busy fights keep flowing: soon after another one only what weighs more gets through. */
  private freeze(seconds: number, weight: number): void {
    if (!this.settings.stops || this.settings.impact === 'off') return;
    seconds *= SHARE[this.settings.impact];
    if (this.hitstopRest > 0 && weight <= this.hitstopWeight && weight < ALWAYS) return;
    this.hitstop = Math.max(this.hitstop, seconds);
    this.hitstopRest = 0.28;
    this.hitstopWeight = weight;
  }

  /** The last of a wave has fallen: time crawls, the view goes there, and a ring runs out from the place. Not if motion is to be kept low. */
  private linger(): void {
    const { grave } = this.feeling;
    if (!grave || !this.settings.looks) return;
    this.feel({ crawl: LAST_OF_WAVE });
    this.rig.linger(grave.x, grave.z);
    this.stillness.begin(grave.x, grave.z, 0.6);
  }

  /** Shows how a boss rises, the first time in a run that this one does. */
  private present(id: number): void {
    const boss = this.sim.state.enemies.find((enemy) => enemy.id === id);
    if (!boss || this.presented.has(boss.kind) || !this.rig.present(id, boss.kind)) return;
    this.presented.add(boss.kind);
    this.hud.set({ entrance: true });
  }

  private readonly tickInput = { ...IDLE };

  /** While a boss makes its entrance the keys do nothing, except that whoever is in a hurry can go on. */
  private nextInput(): PlayerInput {
    if (!this.input.enabled) return IDLE;
    if (this.hud.get().practice?.benchmark) return {...IDLE,...route(this.sim.state.tick)};
    const input = this.input.sample(this.tickInput);
    if (!this.rig.presenting) {
      input.toggleAuto ||= this.turnsAuto;
      this.turnsAuto = false;
      return input;
    }
    if (input.dash || input.volley) this.rig.dismiss();
    return IDLE;
  }

  private announce(kind: HudBanner['kind'], title: string, sub: string): void {
    this.hud.set({ banner: { id: ++this.bannerId, kind, title, sub } });
  }

  /** Announces something that needs saying only once in a run. */
  private explain(kind: HudBanner['kind'], title: string, sub: string): void {
    if (this.told.has(title)) return;
    this.told.add(title);
    this.announce(kind, title, sub);
  }

  /** The season, and the omen that hangs over it. */
  private get setting(): string {
    const { biome, omen } = this.sim.state;
    const { meaning } = BIOME_NAMES[biome];
    return omen ? `${meaning}, ${OMENS[omen.id].meaning}` : meaning;
  }

  /** What the run has come to so far. */
  private get result(): RunResult {
    return outcomeOf(this.sim.state);
  }

  /** A run is under way, or has just ended. */
  private get running(): boolean {
    const { phase } = this.sim.state;
    return phase === 'playing' || phase === 'dead';
  }

  /** Adds to the record what he meets, fells and forges, as long as it is in earnest. */
  private remember(event: GameEvent): void {
    if (this.hud.get().rush || this.offline || this.training || this.sim.state.phase !== 'playing') return;
    if (!this.sim.state.duel) train(this.gains, event);
    const { souls } = this.hud.get();
    let next = souls;
    if (event.type === 'enemySpawn') next = meet(souls, event.kind);
    else if (event.type === 'kill') next = fell(souls, event.kind);
    else if (event.type === 'bladeGained' || event.type === 'bladeMerged') next = forge(souls, event.archetype, event.tier);
    if (next === souls) return;
    this.hud.set({ souls: next });
    // Whoever is new in it is written down at once, the count of the fallen only now and then.
    if (event.type !== 'kill') writeSouls(next);
  }

  private saveBest(): void {
    const { result } = this;
    if (this.offline || this.playback || this.training || !this.running || this.sim.state.duel || isDaily(this.sim.state.seed) || !surpasses(result, this.hud.get().best)) return;
    writeRecord(result);
    this.hud.set({ best: result });
  }

  /** He has fallen or given up. Either way the run counts as far as it went. */
  private lesson = new Lesson();
  private runParries = 0;
  private lastTraining?: PracticeStats;
  private endRun(): void {
    if (this.hud.get().rush) return;
    const setup = this.hud.get().practice;
    if (this.training && setup) {
      if (this.lastTraining === this.training) return;
      this.lastTraining = this.training;
      if (setup.school) this.hud.set({ schoolResult: finishSchool(this.sim.state) });
      else if (!this.ghost && !setup.benchmark) trained(setup, this.sim.state.stats.kills, this.training.parries);
      return;
    }
    if (this.offline) {
      if (!this.restoring && this.hud.get().screen !== 'replay' && this.sim.state.phase === 'dead') clearCheckpoint(this.slot);
      return;
    }
    if (this.playback || this.training || !this.running) return;
    writeSouls(this.hud.get().souls);
    // A duel is between the two of them.
    if (this.sim.state.duel) return;
    this.saveBest();
    const tape = this.sim.takeTape();
    const result = outcomeOf(this.sim.state);
    this.ladder.finish(result, tape);
    if (tape && this.sim.state.phase === 'dead' && this.sim.state.tick > 1) {
      this.defeat = { bytes:tape, seed:this.sim.state.seed, tick:this.sim.state.tick };
      this.hud.set({ rewindReady:true });
    }
    if (tape) this.lesson.finish();
    if (tape) weekly(Date.now(), result, this.runParries, this.gains);
    if (tape && this.sim.state.tick > 0) archive({
      ...result, seed: this.sim.state.seed, ticks: this.sim.state.tick, taken: this.sim.state.stats.damageTaken,
      rules: RULES, at: Date.now(), downfall: this.sim.state.phase === 'dead' ? this.ledger.downfall : null,
    }, tape, this.gains);
  }

  /** Writes down how a duel has ended, and says so. */
  private settle(won: { unscathed: boolean } | null): void {
    const { duel } = this.sim.state;
    if (!duel) return;
    const { duels } = this.hud.get();
    const verdict = judge(duels, duel.kind, duel.time, won);
    const { rush } = this.hud.get();
    if (rush) {
      const { hp, maxHp } = this.sim.state.player;
      this.input.release();
      this.hud.set({ screen:'verdict', banner:null, duelTime:duel.time, verdict,
        rush:won ? clearGate(rush,duel.time,won.unscathed,hp/maxHp) : rush });
      return;
    }
    const next = enter(duels, verdict);
    if (next !== duels) writeDuels(next);
    this.input.release();
    this.hud.set({ screen: 'verdict', banner: null, duels: next, duelTime: duel.time, verdict });
  }

  private publish(dt: number): void {
    this.perfTime += dt;
    this.perfFrames++;
    this.hudTimer -= dt;
    if (this.hudTimer > 0) return;
    this.hudTimer = HUD_INTERVAL;
    this.panelsTimer -= HUD_INTERVAL;
    if (this.ctx && this.panelsTimer <= 0 && this.sim.state.phase === 'playing') {
      this.panelsTimer = PANELS_INTERVAL;
      this.ctx.panels = readPanels();
      this.rig.panels = this.ctx.panels;
    }
    const { player, soul, volley, wheel, formation, wave, offer, blessings, rank, boss, blades, enemies, stats, biome, omen, intent, myriad, duel, toll, grove, guard, ordeal, laden } = this.sim.state;
    const host = boss && enemies.find(({ id }) => id === boss.enemyId);
    const drawing = boss && (host?.attack === 'art' || host?.attack === 'veil' || host?.attack === 'maze') && host.anim !== 'recover';
    const issen = isCutReady(player, enemies);
    if (toll.charge >= 1 && enemies.length >= CROWD && !boss && !duel) this.explain('toll', TOLL.name, 'Strike the great bell: all who hear it reel');
    // Once it stands, and the call of the wave has been read.
    if (grove.fades < 0 && grove.stalks.some(({ age, cut }) => cut < 0 && age > GROVE.grows + 1.5)) this.explain('grove', GROVE.name, 'Cut the bamboo, and it falls the way you strike');
    const last = (host?.kneels ?? 0) > 0;
    // Not in the moment in which he takes it: there is enough to be read then.
    if (guard.lords.length > 0 && guard.restLeft === 0) this.explain('guard', GUARD.name, 'A fallen lord serves you now: One Flash calls it');
    if (issen && !last) this.explain('issen', ISSEN.name, 'It reels, wide open: dash through it');
    const current = this.hud.get();
    const sameBlades =
      current.blades.length === blades.length &&
      blades.every((b, i) => {
        const h = current.blades[i];
        return h.id === b.id && h.tier === b.tier && h.phase === b.phase;
      });
    const sameGifts = current.gifts.reduce((sum, { level }) => sum + level, 0) === BLESSING_ORDER.reduce((sum, id) => sum + blessings[id], 0);
    const sameOffer = offer === this.offer;
    this.offer = offer;
    const patch: Partial<HudState> = {
      hp: player.hp,
      mail: Math.ceil(player.mail),
      maxHp: player.maxHp,
      gauge: soul.gauge,
      need: soul.need,
      fervor: soul.fervor,
      edge: soul.edge / CRESCENT.souls,
      wheelReady: wheel.ready,
      intent: intent.charge,
      calls: intent.ready && !myriad.active,
      autoSlash: player.autoSlash,
      dash: player.dashCooldown > 0 ? 1 - player.dashCooldownLeft / player.dashCooldown : 1,
      issen,
      last: issen && last,
      lords: current.lords.length === guard.lords.length ? current.lords : [...guard.lords],
      lord: guard.lords[guard.next] ?? null,
      lordReady: 1 - guard.restLeft / guard.rest,
      ride: player.action === 'ride' ? 1 - player.actionTime / player.actionDuration : 0,
      held: player.heldBy !== 0,
      volley: volley.phase,
      volleyReady: volley.phase === 'cooldown' && volley.cooldown > 0 ? 1 - volley.cooldownLeft / volley.cooldown : 1,
      formation: formation.id,
      bell: bellRested(formation),
      blades: sameBlades ? current.blades : blades.map(({ id, archetype, tier, phase }) => ({ id, archetype, tier, phase })),
      answer: answerTo(this.sim.state),
      wave: wave.number,
      wavePhase: wave.phase,
      remaining: wave.remaining,
      gate: enemies.some(({ kind, anim }) => kind === 'gate' && anim !== 'death'),
      offer: sameOffer ? current.offer : (offer?.lotuses.map(({ blessing, level }) => ({ blessing, level, bond: wakenedBy(blessings, blessing) })) ?? null),
      near: offer ? this.lotuses.findIndex((place) => place && Math.hypot(place.x - player.x, place.z - player.z) < OFFER.radius * 1.6) : -1,
      pledge: offer?.oath?.id ?? null,
      oath: this.sim.state.oath,
      gifts: sameGifts ? current.gifts : BLESSING_ORDER.filter((id) => blessings[id] > 0).map((id) => ({ blessing: id, level: blessings[id], bond: isBonded(blessings, bondOf(id)) ? bondOf(id) : null })),
      rank: rank.index,
      rankPoints: rank.points,
      rankFloor: rank.floor,
      rankNext: rank.next,
      power: lastingPower(rank) * (this.sim.state.school ? this.sim.state.school.stats.power / 100 : 1),
      boss: boss && keep(current.boss, { kind: host && isLord(host.kind) ? host.kind : null, name: boss.name, epithet: boss.epithet, hp: boss.hp / boss.maxHp, phase: boss.phase, cracks: host?.wounds ?? 0, art: drawing ? boss.art : null }),
      biome,
      omen: omen?.id ?? null,
      lit: omen?.lit ?? false,
      bolts: ordeal && ordeal.phase !== 'passes' ? ordeal.bolts - ordeal.fates.length : 0,
      laden,
      kills: stats.kills,
      bossKills: stats.bossKills,
      time: stats.time,
      duelTime: duel ? Math.floor(duel.time * 10) / 10 : 0,
    };
    if(this.settings.radar && !this.rig.presenting){
      patch.radar=threatsOf(this.sim.state,1,(x,y,z)=>this.sight.isBeyond(x,y,z))
        .filter(t=>!t.faint).slice(0,3).map((t,i)=>{
          const dir=Math.round(this.sight.wayTo(t.x,t.y,t.z)*4/Math.PI);
          return (i+1)+' '+['↑','↗','→','↘','↓','↙','←','↖'][(8+dir)%8]+' '+(t.left>0?t.left.toFixed(1)+'s':'NOW');
        }).join('   ·   ');
    }else patch.radar='';
    if(this.ghost){
      const delta=this.sim.state.rank.points-this.ghost.sim.state.rank.points;
      patch.rivalDelta='Ghost '+(this.ghost.finished?'finished ':'')+'· '+(delta>=0?'+':'')+delta+' pts';
    }
    patch.coaching = this.training?.feedback ?? "";
    if (current.debug) patch.fight = this.observe();
    if (this.perfTime >= 0.5) {
      const { render, memory, programs } = this.renderer.info;
      const passes=this.meter.report();
      const costs=Object.values(passes);
      const total=costs.some(p=>p.gpuMs!==null)?costs.reduce((s,p)=>s+(p.gpuMs??0),0):null;
      const bottleneck=pressure(this.cpuUpdateMs,total,this.settings.targetFps);
      this.cpuLimited=bottleneck==='CPU';
      patch.perf = {
        bottleneck,
        profile: this.profiling ? this.profiler.report() : undefined,
        fps: Math.round(this.perfFrames / this.perfTime),
        frameMs: Math.round((this.perfTime / this.perfFrames) * 10000) / 10,
        scriptMs: Math.round((this.perfBusy / this.perfFrames) * 10) / 10,
        calls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
        gpuMemory: this.memory.report().total,
        programs: programs?.length ?? 0,
        dpr: Math.round(this.renderer.getPixelRatio() * 100) / 100,
        passes,
      };
      this.perfTime = 0;
      this.perfFrames = 0;
      this.perfBusy = 0;
    }
    this.hud.set(patch);
  }

  /** What the inspector wants to know of the fight. */
  private observe(): FightSample {
    const { ledger, hitstop } = this;
    const { player, school, blessings, telegraphs, soul } = this.sim.state;
    const w = this.core.windows();
    const ticks = (s:number) => Math.max(0,Math.ceil(s/TICK - 1e-6));
    const guard = w.guarding ? 'raised' : player.threatId && player.threatIn <= PARRY.notice ? 'threat' : '—';
    const stacks = Object.entries(blessings).filter(([,n])=>n).map(([k,n])=>k+'×'+n);
    const windows: FightSample['windows'] = [
      ['Action · combo',player.action+' · '+(player.combo+1)],
      ['Hitboxes · cut/bolt/wave',Number(w.strike)+' / '+w.bolts+' / '+w.waves],
      ['Telegraphs',String(telegraphs.length)],
      ['I-frame / dodge (ticks)',ticks(player.invulnLeft)+' / '+ticks(w.dodge)],
      ['Guard · impact',guard+' · '+(player.threatId ? ticks(player.threatIn)+'t' : '—')],
      ['Queue · cut/dash/cast',[w.slash,w.dash,w.volley].map(ticks).join(' / ')],
      ['Cancel · follow/grace',(w.canCancel?'open':'—')+' · '+w.follow+'/'+w.grace],
      ['Perfect guard',w.precise ? w.precise+' ticks' : '—'],
      ['Poise'+(w.armored?' · armored':''),school ? school.poise.toFixed(0)+'/'+school.stats.poise : '—'],
      ['Fervor · mail',Math.round(soul.fervor*100)+'% · '+Math.ceil(player.mail)],
      ['Buffs',stacks.join(' ') || '—'],
      ['Set · focus',(school?.stats.resonance || '—')+(school?.focus?' · ready':'')],
    ];
    return { windows, windups: windupsOf(this.sim.state), hitstop, halted: this.halts.rates()[0]?.[1] ?? 0, dealt: ledger.rates, suffered: ledger.suffered };
  }

  private applySize(): void {
    this.resized = false;
    if (this.screenRatio !== window.devicePixelRatio) {
      this.screenRatio = window.devicePixelRatio;
      this.tune();
    }
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const dpr = Math.min(this.screenRatio || 1, QUALITY[this.settings.quality].maxDpr) * this.governor.scale * this.finer;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.post.setSize(Math.floor(width * dpr), Math.floor(height * dpr));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** The field reuses decoded title assets. Its renderer takes over their final disposal. */
  takeAssets(): LoadedAssets | null {
    const assets = this.assets;
    this.assets = null;
    return assets;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const target = window as Window & { __HON_KIEM__?: { app: GameApp } };
    if (target.__HON_KIEM__?.app === this) Reflect.deleteProperty(target, '__HON_KIEM__');
    this.framesEnabled = false;
    Flinch.share = 1;
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.resize.disconnect();
    this.input.dispose();
    this.ladder.dispose();
    this.sound.dispose();
    for (const system of this.systems.reverse()) system.dispose();
    this.systems = [];
    this.post.dispose();
    this.profiler.enable(false);
    this.meter.dispose();
    this.env.dispose();
    this.assets?.dispose();
    this.assets = null;
    this.ctx = null;
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
