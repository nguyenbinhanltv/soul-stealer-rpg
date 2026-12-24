/** Keyboard, mouse and on-screen controls, merged into one PlayerInput per tick. */
import type { PlayerInput } from '../game/types';

type Edge = 'slash' | 'dash' | 'volley' | 'wheel' | 'myriad' | 'formation' | 'cycleTarget' | 'toggleAuto';

const MOVE_KEYS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const EDGE_KEYS: Record<string, Edge> = {
  KeyJ: 'slash',
  Space: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyE: 'volley',
  KeyK: 'volley',
  KeyR: 'wheel',
  KeyL: 'wheel',
  KeyX: 'myriad',
  KeyO: 'myriad',
  KeyC: 'formation',
  KeyI: 'formation',
  KeyQ: 'cycleTarget',
  KeyF: 'toggleAuto',
};

const DASH_KEYS = Object.keys(EDGE_KEYS).filter((code) => EDGE_KEYS[code] === 'dash');

/** Bits of `event.buttons`. */
const LEFT = 1;
const RIGHT = 2;

export interface InputHandlers {
  onPause(): void;
  onDebug(): void;
  onBiome(index: 0 | 1 | 2): void;
  onSound(): void;
}

export class InputController {
  /** Off on menus, so keys reach buttons and nothing is queued for the run. */
  enabled = false;

  private readonly held = new Set<string>();
  private readonly edges = new Set<Edge>();
  private readonly stick = { x: 0, z: 0 };
  private pointerSlash = false;
  /** Mouse buttons that are down, as in `event.buttons`. */
  private mouse = 0;
  private touchSlash = false;
  private touchDash = false;
  private readonly abort = new AbortController();

  constructor(surface: HTMLElement, handlers: InputHandlers) {
    const options = { signal: this.abort.signal };
    window.addEventListener(
      'keydown',
      (event) => {
        // Whoever types a name plays nothing with it.
        if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLInputElement) return;
        if (event.code === 'Backquote' || event.code === 'F3') {
          event.preventDefault();
          if (!event.repeat) handlers.onDebug();
          return;
        }
        if ((event.code === 'Escape' || event.code === 'KeyP') && !event.repeat) {
          handlers.onPause();
          return;
        }
        if (event.code === 'KeyM' && !event.repeat) {
          handlers.onSound();
          return;
        }
        if (!this.enabled) return;
        if (event.code in MOVE_KEYS || event.code in EDGE_KEYS) event.preventDefault();
        if (event.repeat) return;
        this.held.add(event.code);
        const edge = EDGE_KEYS[event.code];
        if (edge) this.edges.add(edge);
        const digit = ['Digit1', 'Digit2', 'Digit3'].indexOf(event.code);
        if (digit >= 0) handlers.onBiome(digit as 0 | 1 | 2);
      },
      options,
    );
    window.addEventListener(
      'keyup',
      (event) => {
        // macOS never reports a key let go while Cmd is down, so it would stay held.
        if (event.key === 'Meta') this.held.clear();
        else this.held.delete(event.code);
      },
      options,
    );
    window.addEventListener('blur', () => this.release(), options);
    // With one mouse button down, a second one is reported as a move, so every event is compared with the last.
    const press = (event: PointerEvent) => {
      if (!this.enabled || event.pointerType === 'touch') return;
      const pressed = event.buttons & ~this.mouse;
      if (pressed & LEFT) {
        this.pointerSlash = true;
        this.edges.add('slash');
      }
      if (pressed & RIGHT) this.edges.add('volley');
    };
    // On the window, and so after `press`: a button may be let go anywhere.
    const track = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      this.mouse = event.buttons;
      if (!(event.buttons & LEFT)) this.pointerSlash = false;
    };
    for (const type of ['pointerdown', 'pointermove'] as const) surface.addEventListener(type, press, options);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, track, options);
    surface.addEventListener('contextmenu', (event) => event.preventDefault(), options);
  }

  /** On-screen stick, each axis -1..1 (z grows towards the viewer). */
  setStick(x: number, z: number): void {
    this.stick.x = x;
    this.stick.z = z;
  }

  /** On-screen buttons. */
  press(edge: Edge): void {
    if (this.enabled) this.edges.add(edge);
  }

  setSlash(down: boolean): void {
    if (down) this.press('slash');
    this.touchSlash = down;
  }

  /** A finger on the button dashes, and rides on for as long as it stays there. */
  setDash(down: boolean): void {
    if (down) this.press('dash');
    this.touchDash = down && this.enabled;
  }

  /** Reads the input for one tick. One-shot presses are consumed. */
  sample(): PlayerInput {
    let x = this.stick.x;
    let z = this.stick.z;
    for (const code of this.held) {
      const axis = MOVE_KEYS[code];
      if (!axis) continue;
      x += axis[0];
      z += axis[1];
    }
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    const input: PlayerInput = {
      moveX: x,
      moveZ: z,
      slash: this.pointerSlash || this.touchSlash || this.held.has('KeyJ') || this.edges.has('slash'),
      dash: this.edges.has('dash'),
      dashHeld: this.touchDash || DASH_KEYS.some((code) => this.held.has(code)),
      volley: this.edges.has('volley'),
      wheel: this.edges.has('wheel'),
      myriad: this.edges.has('myriad'),
      formation: this.edges.has('formation'),
      cycleTarget: this.edges.has('cycleTarget'),
      toggleAuto: this.edges.has('toggleAuto'),
    };
    this.edges.clear();
    return input;
  }

  /** Forgets everything held, for pausing and losing focus. */
  release(): void {
    this.held.clear();
    this.edges.clear();
    this.pointerSlash = false;
    this.touchSlash = false;
    this.touchDash = false;
    this.setStick(0, 0);
  }

  dispose(): void {
    this.abort.abort();
    this.release();
  }
}
