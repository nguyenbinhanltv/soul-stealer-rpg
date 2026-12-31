import { FieldScore } from '../world/fieldScore';
import { onFoot } from '../world/walkReplay';
import { gateCue, loud } from '../world/warnings';
import type { GateInfo } from '../world/protocol';
import { accountTower } from '../flags';
import { TowerLink } from '../net/tower';
import { WorldLink } from '../net/world';
import { WorldView } from '../render/worldView';
import type { LoadedAssets } from '../render/assets';
import { heldKeys, key, neutral, slotKeys, type Effect, type Input, type Pose, type Reply } from '../world/protocol';
import { underWater } from '../world/relics';
import type { Dungeon } from '../world/runs';
import { distance, pt, type Point } from '../world/shore';
import { Soundscape } from '../audio/Soundscape';
import type { Cue } from '../audio/cues';
import { silent, worldCue } from '../audio/worldCues';
import { profile } from '../world/progression';
import { level } from '../world/build';
import type { BodyId } from '../world/bodies';
import type { Calling } from '../world/callings';
import type { Rehearsal } from '../world/rehearsal';
import type { Word } from '../world/say';

import { speak } from '../i18n';
import { flags } from '../flags';
import type { Slot } from '../slots';
import { keymapOf, TOWER, WORLD } from './commands';
import { handOf } from './hands';
import { InputController } from './input';
import { defaultQuality } from '../render/quality';
import { hud } from '../ui/store';
import { readChosen, settingsOf, writeChosen, type Chosen, type Settings } from './settings';

const settled = (chosen: Chosen) =>
  settingsOf(chosen, { quality: defaultQuality(), calm: matchMedia('(prefers-reduced-motion: reduce)').matches });

export class WorldApp {
  private stop = new AbortController();
  private view?: WorldView;
  private frame = 0;
  readonly input: InputController;
  private slashing = false;
  /** The slots that were down when he was last told of. */
  private held = 0;
  private now = 0;
  private since = 0;
  private moving = false;

  private axes = pt(0, 0);
  private hidden = document.hidden;
  private lost = false;
  private modal = true;
  private sound: Soundscape;
  private readonly score = new FieldScore();
  private blurred = false;
  private lastGate?: GateInfo['phase'];
  private audible: 'full' | 'soft' = 'full';
  private lastLevel = 1;
  private lastRumble = 0;
  readonly link: WorldLink;
  private rehearsal?: Rehearsal;
  readonly shiftForSheet = (offset: number) => this.view?.setSheetOffset(offset);
  /** Whose door is open on the page, so that he is here when it is gone through. */
  readonly near = (door?: Dungeon) => {
    if (this.view) this.view.lords.door = door;
  };
  /** How the match has ended is read, and whoever has fought it stands beside that. */
  set lingers(value: boolean) {
    if (this.view) this.view.lingers = value;
  }
  set menu(open: boolean) {
    this.modal = open;
    this.updateControls();
  }
  private updateControls() {
    const enabled = !this.modal && !this.hidden && !this.lost;
    if (this.input.enabled === enabled) return;
    this.release();
    this.input.enabled = enabled;
  }
  private release = () => {
    this.input.release();
    this.slashing = false;
    this.held = 0;
    this.axes = pt(0, 0);
    this.moving = false;
    this.view?.motion.stopWalking();
    // An automatic trip holds no keys, so a lost focus does not end it. A hidden page sends nothing, and the server
    // lets the trip stand still and ends it after a few seconds. Opening a page of the book ends it at once.
    if (this.link.frame?.walking || (this.link.frame?.trip && this.modal)) this.link.action('halt');
    this.link.input(neutral());
  };
  /** What is heard now. The speaker button changes it for this visit without touching the settings. */
  get level() {
    return this.sound.level;
  }
  get mute() {
    return this.sound.level === 'off';
  }
  set mute(muted: boolean) {
    this.sound.setLevel(muted ? 'off' : this.audible);
  }
  /** Keeps what the player has changed, for the lake game too, and lets it take hold at once. */
  set(change: Chosen) {
    this.keep({ ...readChosen(), ...change });
    this.apply({ ...hud.get().settings, ...change }, change.sound);
  }
  /** Takes back all that was ever set, in the tower too. */
  resetSettings() {
    this.keep({});
    const settings = settled({});
    this.apply(settings, settings.sound);
  }
  private keep(chosen: Chosen) {
    const before = readChosen();
    writeChosen(chosen);
    this.account?.chose(before, chosen);
  }
  /** Only with the switch: the account knows the language, the keys and what helps to see. */
  private readonly account = accountTower
    ? new TowerLink({ idle: () => true, adopted: () => undefined, chose: (chosen) => this.apply(settled(chosen)), tell: () => undefined }, false)
    : null;
  /** `sound` only if he has set it: the speaker button may have silenced it meanwhile. */
  private apply(settings: Settings, sound?: Settings['sound']) {
    const before = hud.get().settings;
    hud.set({ settings });
    if (settings.language !== before.language) speak(settings.language).catch(() => undefined);
    if (sound) {
      if (sound !== 'off') this.audible = sound;
      this.sound.setLevel(sound);
    }
    this.sound.setOutput(settings.output);
    this.sound.setVolumes(this.link.frame?.areaPreview ? settings.fieldMusic / 100 : 0, settings.effects / 100);
    if (settings.keys !== before.keys || settings.binds !== before.binds) this.bind();
    this.input.precise = settings.precise;
    this.view?.set(settings);
  }
  incoming(p: Point) {
    return this.view?.incoming(p);
  }
  bladePhase(slot: number) {
    return this.view?.blades.phase(slot) ?? 'orbit';
  }
  /** Why the last skill that was asked for did nothing. */
  refusal() {
    const { frame } = this.link;
    return frame && this.view?.motion.refusal(frame, performance.now());
  }
  goal = 'grove';
  /** Two things are offered at once. */
  offersTwo = false;
  /** One of several things that stand side by side can be chosen. */
  choosing = false;
  private bind() {
    const { settings, hand } = hud.get();
    this.input.bind(keymapOf(settings, hand));
  }
  /** Every calling has its skills on keys of their own. */
  private take(calling?: Calling, craft?: object) {
    const hand = handOf(calling, craft);
    if (hud.get().hand === hand) return;
    hud.set({ hand });
    this.bind();
  }

  constructor(
    private host: HTMLElement,
    receive: (msg: Reply) => void,
    state: (s: Word) => void,
    private shortcut: (k: string) => void,
  ) {
    const settings = hud.get().settings;
    this.sound = new Soundscape(settings.sound);
    if (settings.sound !== 'off') this.audible = settings.sound;
    this.sound.setOutput(settings.output);
    this.sound.setVolumes(0, settings.effects / 100);
    this.input = new InputController(host, {
      onPause: () => shortcut('Escape'),
      onSound: () => shortcut('mute'),
      onPadLost: () => this.input.release(),
      onDevice: (pad) => hud.set({ pad }),
      onPadPress: this.sound.wake,
      onSlash: (x, z) => {
        // A guard that reaches the region after contact cannot be backdated.
        // Send the first press now. The next sample still owns the release.
        const f = this.link.frame;
        if (!f?.areaPreview || f.duel || f.dead || this.rehearsal || this.slashing || !this.link.connected) return;
        // It says nothing about the skills, so whatever is down there stays down.
        if (this.sendControls(x, z, key.slash, performance.now(), this.holds())) this.slashing = true;
      },
      onDebug: () => {},
      // No picture is taken here, and nobody can give this key to anything else.
      onPicture: () => shortcut('second'),
      onSelect: () => shortcut('select'),
      onSecond: () => shortcut('second'),
      offersTwo: () => flags.keys && this.offersTwo,
      choosing: () => this.choosing,
      // Without the switch these come with the next sample, as they always have.
      onPage: flags.keys ? (page) => shortcut(page === 'book' ? 'forge' : page) : undefined,
      onGroup: (step) => shortcut(step > 0 ? 'next' : 'previous'),
      onLook: () => {},
      onBiome: (set) => shortcut('set:' + set),
    });
    hud.set({ hand: WORLD });
    this.bind();
    this.input.precise = settings.precise;
    this.link = new WorldLink((msg) => {
      if (msg.op === 'frame' && !this.lost && !this.hidden) {
        const self = this.link.actors.get(this.link.me);
        if (self) {
          this.take(self.calling, flags.keys ? msg.craft : undefined);
          // Reserve the sound and particle budgets for this player's actions first.
          msg.events.sort((a, b) => Number(!!a.remote) - Number(!!b.remote) || distance(a, self) - distance(b, self));
          const audible = this.view?.receive(msg, self, [...this.link.actors.values()]) ?? msg.events;
          if (!this.link.staged) {
            const winter = msg.area === 'lake' && msg.winter;
            const dangers = this.view?.warnings.read(msg, self, this.link.actors.values());
            if (dangers?.length) {
              const gain = 1 / Math.sqrt(dangers.length);
              for (const danger of dangers) {
                const cue: Cue = { sound: loud(danger) ? 'roar' : 'warn', x: danger.x, gain };
                this.sound.effect(cue, self.x, winter ? 'winter' : 'spring', 0, 'danger');
              }
            }
            const gate = msg.areaPreview && msg.area === 'shore' && !msg.duel && !msg.run ? msg.gate : undefined;
            const signal = gate && gateCue(this.lastGate, gate);
            this.lastGate = gate?.phase;
            if (signal) this.sound.effect({ sound: signal }, self.x, 'spring', 0, 'local');
            this.feedback(self, audible, winter);
          }
        }
      }
      if (msg.op === 'welcome') {
        this.score.reset();
        this.sound.updateField();
        this.view?.motion.reset();
        this.view?.hand.reset();
        this.view?.skills.reset();
        this.view?.warnings.reset();
        this.lastGate = undefined;
      }
      if (msg.op === 'welcome' || msg.op === 'hero') {
        const n = profile(msg.hero)?.index ?? level(msg.hero.xp);
        if (msg.op === 'hero' && n > this.lastLevel) this.sound.effect({ sound: 'rank' }, 0, 'spring');
        this.lastLevel = n;
      }
      receive(msg);
    }, state);
    this.account?.soon(0);
  }
  async start(assets: LoadedAssets, progress: (p: number) => void, graphics: (lost: boolean) => void) {
    const signal = this.stop.signal;
    // The development mount check can stop the first engine before it owns any assets.
    await Promise.resolve();
    if (signal.aborted) return;
    void this.sound
      .prepare()
      .then(this.sound.wake)
      .catch(() => {});
    this.view = await WorldView.start(this.host, assets, signal, progress, hud.get().settings);
    this.view.onLead = (e, self, winter) => this.link.staged || this.feedback(self, [e], winter);
    if (signal.aborted) {
      this.view.dispose();
      return;
    }
    this.host.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    this.hidden = document.hidden;
    const visibility = () => {
      const paused = this.hidden || this.lost;
      this.sound.sleep(paused || (this.blurred && !!this.link.frame?.areaPreview));
      this.updateControls();
      if (!paused) {
        this.view?.resume(this.link);
        this.now = performance.now();
      }
    };
    this.view.watchContext(signal, (lost) => {
      this.lost = lost;
      visibility();
      graphics(lost);
    });
    window.addEventListener('blur', () => {
      this.release();
      this.blurred = true;
      if (this.link.frame?.areaPreview) this.sound.sleep(true);
    }, { signal });
    window.addEventListener('focus', () => {
      this.blurred = false;
      this.sound.sleep(this.hidden || this.lost);
    }, { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        this.hidden = document.hidden;
        visibility();
      },
      { signal },
    );
    this.now = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }
  /** Those named strike dummies in the page alone. One of them is played, several are only watched. */
  async rehearse(callings: readonly Calling[], body?: BodyId) {
    const { Rehearsal } = await import('../world/rehearsal');
    if (this.stop.signal.aborted) return;
    this.rehearsal = undefined;
    const staged = callings.length > 1;
    this.link.rehearse((command, seq) => this.rehearsal?.handle(command, seq), staged);
    this.view?.restart();
    this.rehearsal = new Rehearsal(callings, (msg) => this.link.take(msg), staged, body);
  }
  /** `arena` is where somebody new wants to go. Once inside, the connection knows it by itself. */
  join(take = false, arena = this.link.arena) {
    this.sound.wake();
    if (this.rehearsal) {
      this.rehearsal = undefined;
      this.view?.restart();
    }
    this.link.arena = arena;
    this.link.connect(take);
  }
  private feedback(self: Point & Partial<Pick<Pose, 'calling'>>, events: Effect[], winter: boolean) {
    if (this.hidden || !events.length) return;
    const preview = this.link.frame?.areaPreview;
    const others = preview ? hud.get().settings.others / 100 : 1;
    const seen = new Set<string>();
    for (const e of events) {
      if (e.remote && !others) continue;
      // Private confirmation of a blocked attack, even from beyond the usual 12 m sound radius.
      if (e.type === 'shield') {
        if (!e.remote && !seen.has('shield')) {
          seen.add('shield');
          this.sound.effect({ sound: 'pierce', x: e.x, rate: 0.72 }, self.x, winter ? 'winter' : 'spring', 0, 'local');
        }
        continue;
      }
      const d = distance(e, self),
        local = !e.remote && d < 0.8;
      if (d > 12 || (e.remote && e.type === 'soul')) continue;
      // A circle is heard when it goes off. What it goes on burning is only seen.
      if ((e.type === 'pulse' && !e.chained) || silent(e)) continue;
      const { sound, rate, gain = 1 } = worldCue(e, preview, self.calling);
      if (seen.has(sound)) continue;
      seen.add(sound);
      this.sound.effect(
        {
          sound,
          x: e.x,
          gain: gain * (local ? 1 : Math.max(0.12, 0.64 - d * 0.05) * (e.remote ? 0.34 * others : 1)),
          rate,
        },
        self.x,
        winter ? 'winter' : 'spring',
        0,
        preview ? (e.remote ? 'remote' : 'local') : undefined,
      );
      if (local && (e.type === 'parry' || e.hurt) && this.now - this.lastRumble > 120 && hud.get().settings.rumble) {
        this.lastRumble = this.now;
        this.input.rumble(e.type === 'parry' ? 0.62 : 0.33);
      }
    }
  }
  /** What the slots that this calling has come to, by one of the tables of the protocol. */
  private bits(table: Record<Slot, number>, on: (slot: Slot) => boolean) {
    return hud.get().hand.slots.reduce((sum, slot) => sum | (on(slot) ? table[slot] : 0), 0);
  }
  /** The skills that are still down. The older version of the protocol knows of no release. */
  private holds() {
    return this.link.frame?.rests ? this.bits(heldKeys, this.input.holding) : 0;
  }
  private sendControls(x: number, z: number, keys: number, now: number, held: number) {
    const data: Input = { x, z, keys, ...(held && { held }) };
    this.held = held;
    const seq = this.link.input(data);
    const self = this.link.actors.get(this.link.me);
    if (seq) this.moving = !!(x || z);
    // Also those that press no key: the last of them says which way he faces.
    if (self && this.link.frame) this.view?.motion.press(seq, data, performance.now(), this.link.frame, self, this.link.actors.values());
    this.since = now;
    return seq;
  }
  private loop = (now: number) => {
    const dt = Math.max(0, Math.min(0.08, (now - this.now) / 1000));
    this.now = now;
    this.frame = requestAnimationFrame(this.loop);
    if (this.hidden || this.lost) return;
    this.rehearsal?.advance(dt);
    const frame = this.link.frame;
    if (frame?.areaPreview && !this.rehearsal) {
      const self = this.link.actors.get(this.link.me);
      const scene = self && this.link.connected && !this.blurred ? this.score.read(frame, self, now / 1000) : undefined;
      this.sound.updateField(scene, hud.get().settings.fieldMusic / 100, underWater(frame));
    } else this.sound.updateField();
    if (this.link.me) {
      this.input.poll(dt);
      if (this.input.enabled) {
        const sample = this.input.sample(),
          { took } = this.input;
        if (took('interact')) this.shortcut('interact');
        else if (took('map')) this.shortcut('map');
        else if (took('party')) this.shortcut('party');
        else if (took('book')) this.shortcut('forge');
        if (this.input.enabled) {
          this.axes = pt(sample.moveX, sample.moveZ);
          const held = this.holds();
          const keys =
            (sample.dash ? key.dash : 0) |
            this.bits(slotKeys, took) |
            (sample.toggleAuto ? key.auto : 0) |
            (sample.slash && !this.slashing ? key.slash : 0);
          this.slashing = sample.slash;
          const edge = frame && !this.rehearsal && onFoot(frame) && this.moving !== !!(this.axes.x || this.axes.z);
          // Letting go of a skill counts as much as the press.
          if (keys || edge || held !== this.held || now - this.since >= 48) this.sendControls(this.axes.x, this.axes.z, keys, now, held);
        }
      }
    }
    this.view?.draw(this.link, dt, this.axes, this.goal);
  };
  dispose() {
    this.input.dispose();
    hud.set({ hand: TOWER });
    this.stop.abort();
    cancelAnimationFrame(this.frame);
    this.link.dispose();
    this.account?.dispose();
    this.view?.dispose();
    this.sound.dispose();
  }
}
