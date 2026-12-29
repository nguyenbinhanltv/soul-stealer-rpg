/** Picture.tsx draws its original inscription here. UE captures the viewport separately. */
export { inscribe, lettersFor, type Inscription } from '../../../src/ui/picture';

let next = 0;
let pending: { ticket: number; timer: number; resolve: (ok: boolean) => void } | null = null;

export function sheet(): HTMLCanvasElement | null {
  if (pending || !innerWidth || !innerHeight) return null;
  const canvas = document.createElement('canvas');
  const scale = Math.min(2560 / Math.max(innerWidth, innerHeight), Math.sqrt(3.7e6 / (innerWidth * innerHeight)));
  canvas.width = Math.floor(innerWidth * scale);
  canvas.height = Math.floor(innerHeight * scale);
  return canvas;
}

export function printed(ticket: number, saved: boolean) {
  if (pending?.ticket !== ticket) return;
  clearTimeout(pending.timer);
  pending.resolve(saved);
  pending = null;
}

export function keep(canvas: HTMLCanvasElement): Promise<boolean> {
  const host = window.webkit?.messageHandlers?.honkiem;
  if (!host || pending) return Promise.resolve(false);
  const prefix = 'data:image/png;base64,';
  const png = canvas.toDataURL('image/png');
  if (!png.startsWith(prefix) || png.length - prefix.length > 1048576) return Promise.resolve(false);
  const ticket = ++next;
  return new Promise(resolve => {
    pending = { ticket, resolve, timer: window.setTimeout(() => printed(ticket, false), 20000) };
    try {
      host.postMessage(JSON.stringify({ action: 'inscription', ticket, value: png.slice(prefix.length) }));
    } catch {
      printed(ticket, false);
    }
  });
}
