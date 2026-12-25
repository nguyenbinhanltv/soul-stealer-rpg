/** Keyboard, mouse, gamepad and on-screen controls, merged into one PlayerInput per tick. */
import type { PlayerInput } from '../game/types';
import { browserPads, PadReader, type PadBrand, type PadButton } from './gamepad';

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

const keysOf = (edge: Edge) => Object.keys(EDGE_KEYS).filter((code) => EDGE_KEYS[code] === edge);
const DASH_KEYS = keysOf('dash');
const VOLLEY_KEYS = keysOf('volley');

const EDGE_BUTTONS: Partial<Record<PadButton, Edge>> = {
  west: 'slash',
  south: 'dash',
  r1: 'volley',
  r2: 'volley',
  north: 'wheel',
  l2: 'myriad',
  east: 'formation',
  l1: 'cycleTarget',
  r3: 'toggleAuto',
};

/** Seconds a new menu does not listen to a gamepad. */
const PAUSE = 0.35;

/** Bits of `event.buttons`. */
const LEFT = 1;
const RIGHT = 2;

export interface InputHandlers {
  onPause(): void;
  onDebug(): void;
  onBiome(index: number): void;
  onSound(): void;
  /** He has gone over to a gamepad, or back from it to anything else (null). */
  onDevice(pad: PadBrand | null): void;
  /** Something on the gamepad went down, which the browser takes for a touch of the page. */
  onPadPress(): void;
  /** The gamepad he plays with is gone. */
  onPadLost(): void;
  /** In a menu, the right stick turns what is on show, and the triggers bring it nearer (below 0) or take it away. */
  onLook(x: number, z: number, away: number, dt: number): void;
  /** This moment is worth a picture. */
  onPicture(): void;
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
  private touchVolley = false;
  /** The right button went down in the fight. */
  private pointerVolley = false;
  private readonly pad = new PadReader(browserPads);
  private device: PadBrand | null = null;
  /** Buttons still down from a menu. They count again once they have been let go. */
  private readonly carried = new Set<PadButton>();
  /** Seconds since the menus took over. */
  private idle = 0;
  private readonly abort = new AbortController();

  constructor(
    surface: HTMLElement,
    private readonly handlers: InputHandlers,
  ) {
    const options = { signal: this.abort.signal };
    window.addEventListener(
      'keydown',
      (event) => {
        // Those the gamepad has sent are not from the keyboard.
        if (event.isTrusted) this.turnTo(null);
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
        if (event.code === 'KeyV' && !event.repeat) {
          handlers.onPicture();
          return;
        }
        if (!this.enabled) return;
        if (event.code in MOVE_KEYS || event.code in EDGE_KEYS) event.preventDefault();
        if (event.repeat) return;
        this.held.add(event.code);
        const edge = EDGE_KEYS[event.code];
        if (edge) this.edges.add(edge);
        const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
        if (digit >= 0) handlers.onBiome(digit);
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
    window.addEventListener('pointerdown', () => this.turnTo(null), options);
    // With one mouse button down, a second one is reported as a move, so every event is compared with the last.
    const press = (event: PointerEvent) => {
      if (!this.enabled || event.pointerType === 'touch') return;
      const pressed = event.buttons & ~this.mouse;
      if (pressed & LEFT) {
        this.pointerSlash = true;
        this.edges.add('slash');
      }
      if (pressed & RIGHT) {
        this.pointerVolley = true;
        this.edges.add('volley');
      }
    };
    // On the window, and so after `press`: a button may be let go anywhere.
    const track = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      this.mouse = event.buttons;
      if (!(event.buttons & LEFT)) this.pointerSlash = false;
      if (!(event.buttons & RIGHT)) this.pointerVolley = false;
    };
    for (const type of ['pointerdown', 'pointermove'] as const) surface.addEventListener(type, press, options);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, track, options);
    surface.addEventListener('contextmenu', (event) => event.preventDefault(), options);
  }

  /** A finger on the button throws the blades, or marks foes for them until it is lifted. */
  setVolley(down: boolean): void {
    if (down) this.press('volley');
    this.touchVolley = down && this.enabled;
  }

  /** Once a frame. In the menus the gamepad speaks for the keyboard, so every screen understands it. */
  poll(dt: number): void {
    const { pad, handlers } = this;
    const had = pad.connected;
    pad.poll();
    if (had && !pad.connected && this.device) {
      this.turnTo(null);
      handlers.onPadLost();
      return;
    }
    this.idle = this.enabled ? 0 : this.idle + dt;
    if (!pad.connected) return;
    if (pad.active) this.turnTo(pad.brand);
    if (pad.anyPressed) handlers.onPadPress();
    for (const button of this.carried) if (!pad.held(button)) this.carried.delete(button);
    if (this.enabled) {
      if (pad.pressed('start')) handlers.onPause();
      for (const [button, edge] of Object.entries(EDGE_BUTTONS) as [PadButton, Edge][]) if (pad.pressed(button)) this.edges.add(edge);
      return;
    }
    // What closes a menu must not dash as well.
    for (const button of Object.keys(EDGE_BUTTONS) as PadButton[]) if (pad.held(button)) this.carried.add(button);
    const away = Number(pad.held('l2')) - Number(pad.held('r2'));
    if (pad.lookX !== 0 || pad.lookZ !== 0 || away !== 0) handlers.onLook(pad.lookX, pad.lookZ, away, dt);
    const step = pad.walk(dt);
    const menu = [...document.querySelectorAll<HTMLElement>('.menu:not([inert])')].at(-1);
    // A menu that has just come up is not meant by whoever is still dashing.
    if (!menu || this.idle < PAUSE) return;
    const target = menu.contains(document.activeElement) ? (document.activeElement as HTMLElement) : menu;
    const send = (key: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
    if (step) send(step);
    if (pad.pressed('east')) send('Escape');
    else if (pad.pressed('south')) target.click();
    else if (pad.pressed('start')) menu.querySelector<HTMLElement>('.button--primary')?.click();
  }

  /** Lets a blow be felt by whoever plays with a gamepad. */
  rumble(strength: number): void {
    if (this.device) this.pad.rumble(strength);
  }

  private keeps(button: PadButton): boolean {
    return this.pad.held(button) && !this.carried.has(button);
  }

  private turnTo(device: PadBrand | null): void {
    if (device === this.device) return;
    this.device = device;
    this.handlers.onDevice(device);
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
    let x = this.stick.x + this.pad.x;
    let z = this.stick.z + this.pad.z;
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
      slash: this.pointerSlash || this.touchSlash || this.held.has('KeyJ') || this.keeps('west') || this.edges.has('slash'),
      dash: this.edges.has('dash'),
      dashHeld: this.touchDash || this.keeps('south') || DASH_KEYS.some((code) => this.held.has(code)),
      volley: this.edges.has('volley'),
      volleyHeld: this.touchVolley || this.pointerVolley || this.keeps('r1') || this.keeps('r2') || VOLLEY_KEYS.some((code) => this.held.has(code)),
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
    this.touchVolley = false;
    this.pointerVolley = false;
    this.setStick(0, 0);
  }

  dispose(): void {
    this.abort.abort();
    this.release();
  }
}
