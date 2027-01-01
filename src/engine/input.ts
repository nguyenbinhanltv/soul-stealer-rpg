/** Keyboard, mouse, gamepad and on-screen controls, merged into one PlayerInput per tick. */
import type { PlayerInput } from '../game/types';
import { browserPads, PadReader, type PadBrand, type PadButton } from './gamepad';
import type { Slot } from '../slots';
import { keymapOf, secondOf, TOWER, type Command, type Hand, type Keymap } from './commands';
import type { Action } from './keys';

/** Directions are held, everything else is pressed. */
const AXES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
type Direction = keyof typeof AXES;
/** The tower hears of its skills under the names they have in its rules, which a recorded run knows them by. */
export type Edge = Exclude<Action | Command | 'thrust' | 'chain', Direction>;

const isDirection = (work: Edge | Direction): work is Direction => work in AXES;

/** The names of the four slots in the rules of the tower. The first three are those of the swordsman, whose tapes were there first. */
const RUNG: Readonly<Record<Slot, Edge>> = { q: 'thrust', e: 'volley', r: 'wheel', f: 'chain' };
const isSlot = (work: string): work is Slot => work in RUNG;

/** What a command comes to. Nothing where its slot is empty. */
function workOf(command: Command, { ground, slots }: Hand): Edge | Direction | undefined {
  if (ground !== 'tower' || !isSlot(command)) return command;
  return slots.includes(command) ? RUNG[command] : undefined;
}
const PAGES: ReadonlySet<Edge | Direction> = new Set<Command>(['book', 'map', 'party']);
export type PageKey = 'book' | 'map' | 'party';

/** Seconds a new menu does not listen to a gamepad. */
const PAUSE = 0.35;
/** Milliseconds after the last finger was lifted until the page may move. Its click, and a second tap by whoever is impatient, come sooner. */
const SETTLES = 350;
/** Seconds after which a button that is still down means the second of two offers. */
const LONG = 0.4;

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
  /** Observe an unqueued primary press before the next frame samples it. */
  onSlash?(x: number, z: number): void;
  /** The gamepad he plays with is gone. */
  onPadLost(): void;
  /** In a menu, the right stick turns what is on show, and the triggers bring it nearer (below 0) or take it away. */
  onLook(x: number, z: number, away: number, dt: number): void;
  /** This moment is worth a picture. */
  onPicture(): void;
  /** In the fight: the page that was open last, or in the open world the second of two things that are offered at once. */
  onSelect?(): void;
  /** The key of a page, where that is not an input of the game itself. It is heard on a page too. */
  onPage?(page: PageKey): void;
  /** Whether two things are offered at once. On a gamepad the second is then taken by holding the button for the first. */
  offersTwo?(): boolean;
  onSecond?(): void;
  /** Whether something is offered in a fight that the cross of a gamepad goes through. The stick is left to walk. */
  choosing?(): boolean;
  /** On a page: the group of pages to the left or to the right. Or the next of what is offered in the fight. */
  onGroup?(step: -1 | 1): void;
}

export class InputQueue {
  private readonly ring = Array.from({length:16}, () => ({edge:'slash' as Edge, x:0, z:0, at:0}));
  private head = 0;
  private count = 0;
  private slash = false;
  clear() { this.count = 0; this.slash = false; }
  get waiting() { return this.count > 0; }
  push(edge: Edge, x: number, z: number, at: number) {
    if (this.count === this.ring.length) this.drop();
    const slot = this.ring[(this.head + this.count++) % this.ring.length];
    slot.edge = edge; slot.at = at; slot.x = x; slot.z = z;
  }
  private drop() { this.head = (this.head + 1) % this.ring.length; this.count--; }
  pop(now: number) {
    while (this.count && now - this.ring[this.head].at > 200) this.drop();
    const slot = this.count ? this.ring[this.head] : undefined;
    // A second slash edge needs a release tick in the existing tape format.
    if (slot?.edge === 'slash' && this.slash) { this.slash = false; return null; }
    this.slash = slot?.edge === 'slash';
    if (slot) this.drop();
    return slot;
  }
}

export class InputController {
  precise = false;
  private readonly queue = new InputQueue();
  private axisX = 0;
  private axisZ = 0;
  /** Off on menus, so keys reach buttons and nothing is queued for the run. */
  enabled = false;

  /** What every key does, by its code. */
  private readonly actions = new Map<string, Edge | Direction>();
  /** And every button of the gamepad. */
  private readonly buttons = new Map<PadButton, Edge>();
  /** What the right button of the mouse does. */
  private second: Edge = 'volley';
  private hand: Hand = TOWER;
  private readonly held = new Set<string>();
  private edges = new Set<Edge>();
  /** Those of the last sample. */
  private taken = new Set<Edge>();
  private readonly stick = { x: 0, z: 0 };
  private pointerSlash = false;
  /** Mouse buttons that are down, as in `event.buttons`. */
  private mouse = 0;
  /** He plays on the glass. */
  private fingers = false;
  private touchSlash = false;
  private touchDash = false;
  private touchVolley = false;
  /** The skills with a finger on them. */
  private readonly touched = new Set<Edge>();
  /** The button that may mean either of two offers, and the seconds until it means the second one. */
  private asked: { button: PadButton; left: number } | null = null;
  /** The right button went down in the fight. */
  private pointerVolley = false;
  private readonly pad = new PadReader(browserPads);
  private device: PadBrand | null = null;
  /** What the page has been told of it. */
  private shown: PadBrand | null = null;
  /** A finger or a mouse button is down on the page, or has only just been let go. */
  private pressing = false;
  private released: ReturnType<typeof setTimeout> | undefined;
  /** Buttons still down from a menu. They count again once they have been let go. */
  private readonly carried = new Set<PadButton>();
  /** Seconds since the menus took over. */
  private idle = 0;
  private readonly abort = new AbortController();

  constructor(
    surface: HTMLElement,
    private readonly handlers: InputHandlers,
  ) {
    this.bind(keymapOf({ keys: {} }, TOWER));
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
        const action = this.actions.get(event.code);
        if (!this.enabled) {
          if (action && PAGES.has(action) && !event.repeat) handlers.onPage?.(action as PageKey);
          return;
        }
        if (action) event.preventDefault();
        if (event.repeat) return;
        this.held.add(event.code);
        if (action && !isDirection(action)) this.press(action);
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
    window.addEventListener(
      'blur',
      () => {
        this.release();
        this.letGo();
      },
      options,
    );
    window.addEventListener(
      'pointerdown',
      (event) => {
        this.fingers = event.pointerType === 'touch';
        // What a finger came down on hears of its end, also when it has left the page meanwhile, as the stick does when he
        // falls. Nothing else does then, and as a pointer it may be gone long before, because the browser scrolls with it.
        if (this.fingers) for (const type of ['touchend', 'touchcancel'] as const) event.target?.addEventListener(type, this.lifted);
        clearTimeout(this.released);
        this.pressing = true;
        this.turnTo(null);
      },
      options,
    );
    // With one mouse button down, a second one is reported as a move, so every event is compared with the last.
    const press = (event: PointerEvent) => {
      if (!this.enabled || event.pointerType === 'touch') return;
      const pressed = event.buttons & ~this.mouse;
      if (pressed & LEFT) {
        this.pointerSlash = true;
        this.press('slash');
      }
      if (pressed & RIGHT) {
        this.pointerVolley = true;
        this.press(this.second);
      }
    };
    // On the window, and so after `press`: a button may be let go anywhere.
    const track = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      // Behind the menu of a right click the browser swallows that the button went up. The next move tells it.
      if (this.mouse && !event.buttons) this.letGo();
      this.mouse = event.buttons;
      if (!(event.buttons & LEFT)) this.pointerSlash = false;
      if (!(event.buttons & RIGHT)) this.pointerVolley = false;
    };
    for (const type of ['pointerdown', 'pointermove'] as const) surface.addEventListener(type, press, options);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, track, options);
    surface.addEventListener('contextmenu', (event) => event.preventDefault(), options);
  }

  /** Goes by the keys the player has chosen. */
  bind({ hand, keys, pads }: Keymap): void {
    this.hand = hand;
    this.actions.clear();
    this.buttons.clear();
    for (const [command, codes] of keys) {
      const work = workOf(command, hand);
      if (work) for (const code of codes) this.actions.set(code, work);
    }
    for (const [button, command] of Object.entries(pads) as [PadButton, Command][]) {
      const work = workOf(command, hand);
      if (work && !isDirection(work)) this.buttons.set(button, work);
    }
    this.second = workOf(secondOf(hand), hand) as Edge;
    this.release();
  }

  private holds(action: Edge | Direction): boolean {
    for (const code of this.held) if (this.actions.get(code) === action) return true;
    return false;
  }

  /** A finger on the button throws the blades, or marks foes for them until it is lifted. */
  setVolley(down: boolean): void {
    if (down) this.press('volley');
    this.touchVolley = down && this.enabled;
  }

  /** The same for a skill in one of the four slots. */
  setSkill(slot: Edge, down: boolean): void {
    const work = this.known(slot);
    if (down) this.press(work);
    if (down && this.enabled) this.touched.add(work);
    else this.touched.delete(work);
  }

  /** A button of whoever has four skills in the tower asks for a slot. The rules there have a name for it. */
  private known = (edge: Edge): Edge => (this.hand.ground === 'tower' && this.hand.calling && isSlot(edge) ? RUNG[edge] : edge);

  /** Whether the last sample had this in it. */
  took = (edge: Edge): boolean => this.taken.has(edge);

  /** Whether it is still down, on whatever he plays with. */
  holding = (edge: Edge): boolean => this.touched.has(edge) || (this.pointerVolley && edge === this.second) || this.holds(edge) || this.keeps(edge);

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
      if (pad.pressed('select')) handlers.onSelect?.();
      for (const [button, edge] of this.buttons) {
        if (!pad.pressed(button)) continue;
        if (edge === 'interact' && handlers.offersTwo?.()) this.asked = { button, left: LONG };
        else this.press(edge);
      }
      this.answer(dt);
      // Only what goes down now: whoever holds it, or runs at somebody with the stick, does not mean this.
      const aside = handlers.choosing?.() ? Number(pad.pressed('right')) - Number(pad.pressed('left')) : 0;
      if (aside) handlers.onGroup?.(aside < 0 ? -1 : 1);
      return;
    }
    this.asked = null;
    // What closes a menu must not dash as well.
    for (const button of this.buttons.keys()) if (pad.held(button)) this.carried.add(button);
    const away = Number(pad.held('l2')) - Number(pad.held('r2'));
    if (pad.lookX !== 0 || pad.lookZ !== 0 || away !== 0) handlers.onLook(pad.lookX, pad.lookZ, away, dt);
    const step = pad.walk(dt);
    const menu = [...document.querySelectorAll<HTMLElement>('.menu:not([inert])')].at(-1);
    // A menu that has just come up is not meant by whoever is still dashing.
    if (!menu || this.idle < PAUSE) return;
    const target = menu.contains(document.activeElement) ? (document.activeElement as HTMLElement) : menu;
    const send = (key: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
    if (step) send(step);
    const aside = Number(pad.pressed('r1')) - Number(pad.pressed('l1'));
    if (aside) handlers.onGroup?.(aside < 0 ? -1 : 1);
    // A page may be asking about a price, so there this button only closes, as its hint says.
    if (pad.pressed('east') || (pad.pressed('start') && menu.matches('.hub-page'))) send('Escape');
    else if (pad.pressed('south')) target.click();
    // Deleting a fighter takes the button itself.
    else if (pad.pressed('start') && !menu.querySelector('[data-erase]'))
      menu.querySelector<HTMLElement>('.button--primary')?.click();
  }

  /** Lets a blow be felt in the hand, by a gamepad or by the glass. Not every browser can. */
  rumble(strength: number): void {
    if (this.device) this.pad.rumble(strength);
    else if (this.fingers) navigator.vibrate?.(Math.round(12 + 48 * Math.min(1, strength)));
  }

  /** The first of two offers once the button is let go, the second one if it stays down. */
  private answer(dt: number): void {
    const { asked } = this;
    if (!asked) return;
    asked.left -= dt;
    const over = !this.pad.held(asked.button);
    if (!over && asked.left > 0) return;
    this.asked = null;
    if (over) this.press('interact');
    else this.handlers.onSecond?.();
  }

  private keeps(edge: Edge): boolean {
    for (const [button, each] of this.buttons) if (each === edge && this.pad.held(button) && !this.carried.has(button)) return true;
    return false;
  }

  private turnTo(device: PadBrand | null): void {
    this.device = device;
    this.tell();
  }

  /** The page is laid out anew for each device. Whatever is being touched must not move meanwhile, or another button takes the tap. */
  private tell(): void {
    if (this.pressing || this.shown === this.device) return;
    this.shown = this.device;
    this.handlers.onDevice(this.device);
  }

  /** The same function every time, so that whatever is touched often listens only once. */
  private readonly lifted = (event: Event): void => {
    if (!(event as TouchEvent).touches.length && !this.abort.signal.aborted) this.letGo();
  };

  private letGo(): void {
    clearTimeout(this.released);
    this.released = setTimeout(() => {
      this.pressing = false;
      this.tell();
    }, SETTLES);
  }

  /** On-screen stick, each axis -1..1 (z grows towards the viewer). */
  setStick(x: number, z: number): void {
    this.stick.x = x;
    this.stick.z = z;
  }

  /** On-screen buttons. */
  press(asked: Edge): void {
    if (!this.enabled) return;
    const edge = this.known(asked);
    if (this.handlers.onPage && PAGES.has(edge)) {
      this.handlers.onPage(edge as PageKey);
      return;
    }
    if (!this.precise) {
      if (edge === 'slash' && !this.edges.size && this.handlers.onSlash) {
        this.direction();
        this.handlers.onSlash(this.axisX, this.axisZ);
      }
      this.edges.add(edge);
      return;
    }
    this.direction();
    this.queue.push(edge,this.axisX,this.axisZ,performance.now());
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

  private direction(): void {
    let x = this.stick.x + this.pad.x;
    let z = this.stick.z + this.pad.z;
    for (const code of this.held) {
      const action = this.actions.get(code);
      if (!action || !isDirection(action)) continue;
      x += AXES[action][0];
      z += AXES[action][1];
    }
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    this.axisX = x;
    this.axisZ = z;
  }

  /** A caller that consumes the sample synchronously can supply its own storage. */
  /** Whether he does anything with the controls: walks, or has pressed something that no sample has had yet. */
  get stirs(): boolean {
    this.direction();
    return this.axisX !== 0 || this.axisZ !== 0 || this.edges.size > 0 || this.queue.waiting || this.touchSlash || this.touchDash || this.touchVolley;
  }

  sample(out?: PlayerInput): PlayerInput {
    this.direction();
    const press = this.precise ? this.queue.pop(performance.now()) : undefined;
    if (press) this.edges.add(press.edge);
    const x = press?.edge === 'dash' ? press.x : this.axisX;
    const z = press?.edge === 'dash' ? press.z : this.axisZ;
    const input = out ?? {} as PlayerInput;
    input.moveX = x;
    input.moveZ = z;
    input.slash = press !== null && (this.edges.has('slash') || ((this.pointerSlash || this.touchSlash || this.holds('slash') || this.keeps('slash'))));
    input.preciseDash = this.precise && this.edges.has('dash');
    input.dash = this.edges.has('dash');
    input.dashHeld = this.touchDash || this.keeps('dash') || this.holds('dash');
    input.volley = this.edges.has('volley');
    input.volleyHeld = this.touchVolley || this.touched.has('volley') || (this.pointerVolley && this.second === 'volley') || this.keeps('volley') || this.holds('volley');
    input.wheel = this.edges.has('wheel');
    input.myriad = this.edges.has('myriad');
    input.formation = this.edges.has('formation');
    input.cycleTarget = this.edges.has('cycleTarget');
    input.toggleAuto = this.edges.has('toggleAuto');
    input.thrust = this.edges.has('thrust');
    // Only for whoever has it, so that a sample of the others is what it has always been.
    if (this.hand.ground === 'tower' && this.hand.slots.includes('f')) input.chain = this.edges.has('chain');
    else if (input.chain) input.chain = false;
    [this.edges, this.taken] = [this.taken, this.edges];
    this.edges.clear();
    return input;
  }

  /** Forgets everything held, for pausing and losing focus. */
  release(): void {
    this.held.clear();
    this.queue.clear();
    this.edges.clear();
    this.taken.clear();
    this.touched.clear();
    this.asked = null;
    this.pointerSlash = false;
    this.touchSlash = false;
    this.touchDash = false;
    this.touchVolley = false;
    this.pointerVolley = false;
    this.setStick(0, 0);
  }

  dispose(): void {
    clearTimeout(this.released);
    this.abort.abort();
    this.release();
  }
}
