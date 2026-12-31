/** UI only. No GameApp, simulation loop, network or WebGL canvas. */
import { resetHints, signal } from './notes';
import { printed as finishPicture, sheet } from './print';
import { createRoot } from 'react-dom/client';
import { Interface } from '../../../src/ui/Interface';
import { hud, type GameCommands, type HudState } from '../../../src/ui/store';
import { readChosen, settingsOf, writeChosen, type Chosen } from '../../../src/engine/settings';
import { speak } from '../../../src/i18n';
import { RULES } from 'virtual:rules';
import { PracticeStats } from '../../../src/engine/practice';
import type { PlayerState } from '../../../src/game/types';
import { readRecord } from '../../../src/engine/record';
import { readSouls } from '../../../src/engine/souls';
import { readDuels } from '../../../src/engine/duels';
import { readArms } from '../../../src/engine/arms';
import { codesOf, heir, keymapOf, TOWER } from '../../../src/engine/commands';
import type { PadBrand } from '../../../src/engine/gamepad';
import { ACTIONS } from '../../../src/engine/keys';
import { BIOME_ORDER, BLESSING_ORDER } from '../../../src/game/config';
import styles from '../../../src/styles/index.css?inline';

type Step = Pick<PlayerState, 'action' | 'threatId' | 'threatIn'> & { tick: number; dash: boolean; slash: boolean };
type TrainingFrame = { ms: number; discarded: number; hits: number; parries: number; steps: Step[] };
type Patch = Partial<HudState> & { flowers?: number[]; levels?: number[]; training?: TrainingFrame[]; fresh?: boolean };

declare global {
  interface Window {
    webkit?: { messageHandlers?: { honkiem?: { postMessage(data: string): void } } };
    honkiem: {
      update(patch: Patch): void;
      place(points: number[][]): void;
      key(code: string): void;
      notice(message: string): void;
      printed(ticket: number, saved: boolean): void;
      auto(value: boolean): void;
      frame(fps: number): void;
      pad(button: string): void;
      device(brand: HudState['pad']): void;
      signal: typeof signal;
    };
  }
}

const style = document.createElement('style');
// A saved status can overlap a paint choice. Keep the layout, let the click through.
style.textContent = styles + '\nhtml, body { background: transparent; }\n.picture__said { pointer-events: none; }';
document.head.append(style);
function send(action: string, value: unknown = null) {
  window.webkit?.messageHandlers?.honkiem?.postMessage(JSON.stringify({ action, value }));
}

const defaults = { quality: 'high' as const, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
// Map physical keys once per change. Gameplay edges go straight to the UE controller.
function sendSettings(current: HudState['settings']) {
  const map = keymapOf(current, TOWER);
  const bindings = Object.fromEntries(ACTIONS.map(a => [a, codesOf(map, heir(a, TOWER))]));
  send('settings', { ...current, bindings });
}
let chosen = readChosen();
const settings = settingsOf(chosen, defaults);
const best = readRecord();
const duels = readDuels();
hud.set({ screen: 'title', progress: 1, settings, best, duels, arms: readArms(duels), souls: readSouls(best) });
let audible = settings.sound === 'off' ? 'full' as const : settings.sound;
function apply(next: Chosen) {
  const current = settingsOf(next, defaults);
  if (current.sound !== 'off') audible = current.sound;
  chosen = next;
  writeChosen(chosen);
  hud.set({ settings: current });
  void speak(current.language);
  sendSettings(current);
}
let dismiss = 0;
function unavailable() { notice('Not available in this development build'); }
function notice(message: string) {
  clearTimeout(dismiss);
  hud.set({ awaits: true, preparing: message });
  dismiss = window.setTimeout(() => hud.set({ awaits: false }), 2400);
}
// The same full-viewport pins as GameApp.placeLabel. Remember the latest
// projection if a frame arrives before React has attached the label.
const labels = new Map<number, HTMLElement>();
let projections: number[][] = [];
function place(index: number, node: HTMLElement) {
  const point = projections[index];
  if (!point) return;
  const left = Math.max(8, Math.min(92, point[0] * 50 + 50));
  const top = Math.max(20, Math.min(78, 50 - point[1] * 50));
  node.style.transform = `translate(${left.toFixed(3)}%, ${top.toFixed(3)}%)`;
}

let stats: PracticeStats | null = null;

// Reuse the web coach and frame ring. No JS clock or second simulation.
function sample(patch: Partial<HudState>, frames: TrainingFrame[], fresh: boolean) {
  if (fresh || patch.screen === 'title') {
    stats = patch.practice && patch.screen !== 'title' ? new PracticeStats() : null;
    patch.sample = null;
    patch.coaching = '';
  }
  if (!stats) return;
  for (const { ms, discarded, hits, parries, steps } of frames) {
    stats.frame(ms);
    stats.discard(discarded);
    for (const step of steps) {
      // The two supported Spring waves have no grabs.
      const { action, threatId, threatIn } = step;
      const p = { action, threatId, threatIn, heldBy: 0 } as PlayerState;
      if (step.dash) stats.respond(step.tick);
      stats.observe(step.tick, p, step.dash, step.slash);
      stats.coach(step.tick, p, step.slash);
    }
    stats.hits += hits;
    stats.parries += parries;
  }
  patch.coaching = stats.feedback;
  if (patch.screen === 'paused' || patch.screen === 'picture' || patch.screen === 'dead') {
    stats.interrupt();
    patch.sample = stats.summary();
  }
}

const game: GameCommands = {
  start: () => send('begin'),
  practice: options => send('practice', options),
  again: () => send('restart'),
  pause: () => send('pause'),
  resume: () => send('resume'),
  toTitle: () => send('title'),
  setBiome: biome => send('season', biome),
  setArms: unavailable,
  setCalling: unavailable, setBody: unavailable, ownCalling: unavailable, showVows: unavailable, swear: unavailable, turnLadder: unavailable,
  showSandbox: sandboxOpen => hud.set({ sandboxOpen }),
  openSettings: () => hud.set({ settingsOpen: true }),
  closeSettings: () => hud.set({ settingsOpen: false }),
  enterGroup: unavailable,
  openPage: unavailable,
  set: patch => apply({ ...chosen, ...patch }),
  resetSettings: () => apply({}),
  toggleSound: () => game.set({ sound: hud.get().settings.sound === 'off' ? audible : 'off' }),
  toggleAuto: () => send('auto'),
  changeFormation: () => send('formation'),
  setFormation: unavailable,
  callSwords: () => send('myriad'),
  toggleDebug: () => {
    const debug = !hud.get().debug;
    hud.set({ debug });
    send('debug', debug);
  },
  openRecord: (page = hud.get().page) => hud.set({ screen: 'record', page }),
  readPage: page => hud.set({ page, acting: false }),
  perform: unavailable,
  closeRecord: () => hud.set({ screen: 'title' }),
  openLadder: span => hud.set({ ladderOpen: true, ladder: { span, calling: null, state: 'failed', board: null, opened: 0 } }),
  closeLadder: () => hud.set({ ladderOpen: false }),
  openPicture() {
    const { screen, paint, settingsOpen } = hud.get();
    if (!settingsOpen && (screen === 'playing' || screen === 'paused')) send('picture', paint);
  },
  closePicture: () => send('unframe'),
  takePicture: () => hud.get().screen === 'picture' ? sheet() : null,
  setPaint(paint) {
    hud.set({ paint });
    send('paint', paint);
  },
  driftPicture: (right, up) => send('drift', { right, up }),
  turnPage: (yaw, pitch) => send('turn', { yaw, pitch }),
  approachPage: factor => send('approach', factor),
  exportBenchmark() {
    const { screen, practice } = hud.get();
    if (stats && practice && (screen === 'paused' || screen === 'dead')) {
      send('export', { rules: RULES, summary: stats.summary(), actions: stats.timeline, intervalsMs: stats.intervalsMs() });
    }
  },
  startDaily: unavailable, startRush: unavailable, rewind: unavailable,
  changeStance: unavailable, nextGate: unavailable, duel: unavailable, leaveDuel: unavailable,
  localRun: unavailable, raceGhost: unavailable, watch: unavailable, seek: unavailable, speed: unavailable,
  sign: unavailable, rename: unavailable, makeCode: unavailable, useCode: unavailable,
  leaveLadder: unavailable, extendLadder: unavailable, putAway: unavailable,
  pin(index, element) {
    if (element) {
      labels.set(index, element);
      place(index, element);
    } else labels.delete(index);
  },
};

/** There while a mouse button is down that has taken over from the gamepad, and until its click has landed. */
let turning: AbortController | undefined;
function turnTo(pad: PadBrand | null) {
  turning?.abort();
  turning = undefined;
  hud.set({ pad });
}
function keyboard(event: Event) {
  // Pad navigation dispatches synthetic key events into the same React menu.
  if (!event.isTrusted || !hud.get().pad) return;
  send('keyboard');
  // The rows move with their key names. What the mouse has pressed stays until its click has landed, as in src/engine/input.ts.
  if (event.type === 'keydown') return turnTo(null);
  turning?.abort();
  turning = new AbortController();
  const { signal } = turning;
  window.addEventListener('pointerup', () => setTimeout(() => signal.aborted || turnTo(null), 350), { once: true, capture: true, signal });
}
window.addEventListener('pointerdown', keyboard, true);
window.addEventListener('keydown', keyboard, true);

let pointer = 0, physical = 0;
function buttons(mask: number) {
  if (mask === pointer) return;
  pointer = mask;
  send('pointer', mask);
}
const aim = (event: PointerEvent) => {
  if (hud.get().screen !== 'playing' || event.pointerType === 'touch') return;
  const target = event.target;
  // Pressing the corner controls must never also swing the katana.
  const control = target instanceof Element && target.closest('button,input,summary,.quick,[role="dialog"]');
  const first = event.type === 'pointerdown' && event.button === 0 ? 1 :
    event.type === 'pointerdown' && event.button === 2 ? 2 : 0;
  const held = (event.buttons | first) & 3;
  const press = control ? 0 : held & ~physical;
  physical = held;
  buttons((pointer & held) | press);
};
window.addEventListener('pointerdown', aim);
window.addEventListener('pointermove', aim);
window.addEventListener('pointerup', e => {
  physical = e.buttons & 3;
  buttons(physical & pointer);
});
const release = () => { physical = 0; buttons(0); };
window.addEventListener('pointercancel', release);
window.addEventListener('blur', release);
window.addEventListener('contextmenu', event => event.preventDefault());

function key(code: string) {
  const s = hud.get();
  if (code === 'Escape' || code === 'KeyP') {
    if (s.settingsOpen) game.closeSettings();
    else if (s.sandboxOpen) game.showSandbox(false);
    else if (s.ladderOpen) game.closeLadder();
    else if (s.screen === 'record') game.closeRecord();
    else if (s.screen === 'picture') game.closePicture();
    else if (s.screen === 'paused') game.resume();
    else if (s.screen === 'playing') game.pause();
  } else if (code === 'KeyM') game.toggleSound();
  else if (code === 'F3' || code === 'Backquote') game.toggleDebug();
  else if (code === 'KeyV') s.screen === 'picture' ? game.closePicture() : game.openPicture();
  else if (/^Digit[1-4]$/.test(code)) game.setBiome(BIOME_ORDER[Number(code.slice(-1)) - 1]);
}

window.honkiem = {
  place(points) {
    projections = points;
    labels.forEach((node, index) => place(index, node));
  },
  update({ flowers, levels, training = [], fresh = false, ...patch }) {
    const s = hud.get();
    sample(patch, training, fresh);
    if (flowers && levels) {
      // No bonds in the first offer. Keep identical references for useLinger.
      if (flowers.length === 0) patch.offer = null;
      else if (!s.offer || flowers.some((id, i) => s.offer?.[i]?.blessing !== BLESSING_ORDER[id])) {
        patch.offer = flowers.map(id => ({ blessing: BLESSING_ORDER[id], level: levels[id] + 1, bond: null }));
      }
      if (s.gifts.length !== levels.filter(Boolean).length || s.gifts.some(g => levels[BLESSING_ORDER.indexOf(g.blessing)] !== g.level)) {
        patch.gifts = BLESSING_ORDER.flatMap((blessing, i) => levels[i] > 0 ? [{ blessing, level: levels[i], bond: null }] : []);
      }
    }
    if (patch.screen && patch.screen !== s.screen) {
      release();
      patch.settingsOpen = patch.sandboxOpen = patch.ladderOpen = false;
      patch.awaits = false;
    }
    if (patch.screen === 'title' || (patch.screen === 'playing' && patch.time !== undefined && patch.time < 0.09)) resetHints();
    hud.set(patch);
  },
  key, notice, signal,
  printed(ticket, saved) {
    finishPicture(ticket, saved);
    if (!saved) notice('Could not save picture');
  },
  frame(fps) {
    if (fps > 0) hud.set({ perf: { ...hud.get().perf, fps, frameMs: 1000 / fps, dpr: devicePixelRatio } });
  },
  device(pad) {
    // The engine hears of the mouse as well, and of a gamepad that is used while the button is still down.
    if (pad || !turning) turnTo(pad);
  },
  pad(button) {
    const menu = [...document.querySelectorAll<HTMLElement>('.menu:not([inert])')].at(-1);
    if (!menu) return;
    const current = document.activeElement;
    const target = current instanceof HTMLElement && menu.contains(current) ? current : menu;
    if (button === 'Accept') target.click();
    else if (button === 'Start') menu.querySelector<HTMLElement>('.button--primary')?.click();
    else target.dispatchEvent(new KeyboardEvent('keydown', { code: button, key: button, bubbles: true, cancelable: true }));
  },
  auto(value) {
    if (hud.get().settings.autoSlash !== value) apply({ ...chosen, autoSlash: value });
  },
};
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
      event.target instanceof HTMLInputElement) return;
  // Cocoa resends unhandled keys. Keep native focus traversal and button activation.
  if (event.code === 'Tab' || ((event.code === 'Enter' || event.code === 'Space') &&
      event.target instanceof Element && event.target.closest('button,summary'))) return;
  event.preventDefault();
  if (!event.repeat) key(event.code);
});
const desktop = { ...game, input: { setStick() {}, press() {}, setSlash() {}, setDash() {}, setVolley() {}, setSkill() {} } };
const root = createRoot(document.getElementById('root')!);
document.fonts.forEach(face => face.load().catch(() => undefined));
// The words are part of this bundle, so they are here at once.
speak(settings.language).then(() => {
  root.render(<Interface game={desktop} />);
  return document.fonts.ready;
}).then(() => requestAnimationFrame(() => {
  sendSettings(hud.get().settings);
  send('ready', [innerWidth, innerHeight]);
}));
