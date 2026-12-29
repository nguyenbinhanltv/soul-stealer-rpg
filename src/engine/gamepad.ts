/**
 * A gamepad in the standard layout. In a fight it gives a direction and what has
 * just been pressed; in the menus its cross and its stick walk the buttons.
 * The browser has no events for any of it, so it is asked once a frame.
 */

/** Indices of the standard layout. */
export const PAD = { south: 0, east: 1, west: 2, north: 3, l1: 4, r1: 5, l2: 6, r2: 7, select: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 } as const;
export type PadButton = keyof typeof PAD;

/** Whose names the buttons carry. */
export type PadBrand = 'xbox' | 'playstation';

/** A worn stick rests a little off its middle; this share of its way counts for nothing, and at the far end it need not go all the way. */
const DEAD = 0.2;
const FULL = 0.94;
/** A trigger counts as pressed from here on. */
const PULLED = 0.35;
/** How far the stick has to lean to walk through a menu; seconds until it goes on by itself, and from step to step. */
const LEAN = 0.6;
const REPEAT = { first: 0.42, next: 0.13 };

export type Step = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export type PadSource = Pick<Gamepad, 'axes' | 'buttons' | 'id' | 'index' | 'mapping' | 'connected'>;

export const brandOf = (id: string): PadBrand => (/sony|playstation|dualshock|dualsense|054c/i.test(id) ? 'playstation' : 'xbox');

/** The stick as a direction of length 0 to 1, without its dead middle. */
export function leanOf(x: number, z: number): { x: number; z: number } {
  const length = Math.hypot(x, z);
  if (length <= DEAD) return { x: 0, z: 0 };
  const share = Math.min(1, (length - DEAD) / (FULL - DEAD)) / length;
  return { x: x * share, z: z * share };
}

export class PadReader {
  /** Direction of the left stick or the cross. */
  x = 0;
  z = 0;
  /** The right stick, which looks about. */
  lookX = 0;
  lookZ = 0;
  brand: PadBrand = 'xbox';
  /** Something on it has moved in this frame. */
  active = false;
  connected = false;
  private index = -1;
  private down = new Set<PadButton>();
  private fresh = new Set<PadButton>();
  private step: Step | null = null;
  private stepLeft = 0;

  constructor(private readonly list: () => readonly (PadSource | null)[]) {}

  /** Asks the pad that was used last, or whichever is touched first. */
  poll(): void {
    const pads = this.list().filter((pad): pad is PadSource => pad !== null && pad.connected && pad.mapping === 'standard');
    const pad = pads.find((other) => other.index !== this.index && isTouched(other)) ?? pads.find((other) => other.index === this.index);
    this.connected = pad !== undefined;
    this.fresh.clear();
    if (!pad) {
      this.index = -1;
      this.down.clear();
      this.x = this.z = this.lookX = this.lookZ = 0;
      this.active = false;
      return;
    }
    if (pad.index !== this.index) {
      this.index = pad.index;
      this.brand = brandOf(pad.id);
    }
    const now = new Set<PadButton>();
    for (const name of Object.keys(PAD) as PadButton[]) {
      const button = pad.buttons[PAD[name]];
      if (button && (button.pressed || button.value > PULLED)) now.add(name);
    }
    for (const name of now) if (!this.down.has(name)) this.fresh.add(name);
    this.down = now;
    const lean = leanOf(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    this.x = lean.x || Number(now.has('right')) - Number(now.has('left'));
    this.z = lean.z || Number(now.has('down')) - Number(now.has('up'));
    const look = leanOf(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    this.lookX = look.x;
    this.lookZ = look.z;
    this.active = now.size > 0 || [lean.x, lean.z, look.x, look.z].some((axis) => axis !== 0);
  }

  held = (button: PadButton): boolean => this.down.has(button);
  pressed = (button: PadButton): boolean => this.fresh.has(button);
  get anyPressed(): boolean {
    return this.fresh.size > 0;
  }

  /** One step through a menu, again and again while it is held. */
  walk(dt: number): Step | null {
    const { x, z } = this;
    const step: Step | null = Math.max(Math.abs(x), Math.abs(z)) < LEAN ? null : Math.abs(x) > Math.abs(z) ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : z > 0 ? 'ArrowDown' : 'ArrowUp';
    if (step !== this.step) {
      this.step = step;
      this.stepLeft = REPEAT.first;
      return step;
    }
    this.stepLeft -= dt;
    if (step === null || this.stepLeft > 0) return null;
    this.stepLeft = REPEAT.next;
    return step;
  }

  /** Lets it be felt, `strength` 0 to 1. Not every browser can. */
  rumble(strength: number): void {
    const pad = this.list().find((other) => other?.index === this.index) as Gamepad | null | undefined;
    const weak = Math.min(1, strength);
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 60 + 180 * weak, strongMagnitude: weak * weak, weakMagnitude: weak * 0.7 }).catch(() => {});
  }
}

const isTouched = ({ axes, buttons }: PadSource) => buttons.some(({ pressed }) => pressed) || [0, 2].some((stick) => Math.hypot(axes[stick] ?? 0, axes[stick + 1] ?? 0) > 0.5);

/** What the browser has; a page without permission may not even ask. */
export function browserPads(): readonly (Gamepad | null)[] {
  try {
    return navigator.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}
