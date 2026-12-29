/** What a picture carries besides itself: a seal with the sign of the season, the name of the game and when it was. */
import type { BiomeId } from '../game/types';
import type { PaintStyle } from '../render/painting';
import { DRAWINGS } from './parts/icons';

export interface Inscription {
  style: PaintStyle;
  season: BiomeId;
  /** Below the name of the game. */
  line: string;
}

const GAME = 'Hồn Kiếm';
const CINNABAR = '#b3341d';
const PAPER = '#ece4d2';
const INK = '#15161a';

/** Shares of the height of the picture, or, held upright, of its width and a little more: as the painter measures. */
const SEAL = { size: 0.074, margin: 0.062 };
const NAME = 0.044;
const LINE = 0.0235;

/** Fetches the letters it is written with. Should they not come, the device has others. */
export async function lettersFor(line: string): Promise<void> {
  const { fonts } = document;
  await Promise.all([fonts.load('500 20px "Hon Kiem Display"', GAME), fonts.load('italic 500 20px "Hon Kiem Display"', line)]).catch(() => {});
}

/** Writes it into the lower right corner of a sheet that is `width` by `height`. */
export function inscribe(context: CanvasRenderingContext2D, width: number, height: number, { style, season, line }: Inscription): void {
  const measure = Math.min(height, width * 1.25);
  const size = SEAL.size * measure;
  const x = width - SEAL.margin * measure - size;
  const y = height - SEAL.margin * measure - size;
  context.save();
  // On the bare picture the words are light, and carry their own shade.
  const bare = style === 'plain';
  if (bare) {
    context.shadowColor = 'rgb(8 9 11 / 0.75)';
    context.shadowBlur = 0.012 * measure;
  }
  context.fillStyle = CINNABAR;
  context.beginPath();
  context.roundRect(x, y, size, size, size * 0.09);
  context.fill();
  context.shadowColor = 'transparent';

  // The sign is cut out of the stone, inside a thin frame.
  context.strokeStyle = PAPER;
  context.lineWidth = size * 0.022;
  context.beginPath();
  context.roundRect(x + size * 0.08, y + size * 0.08, size * 0.84, size * 0.84, size * 0.05);
  context.stroke();
  const { path, turns = 1 } = DRAWINGS[season];
  const sign = new Path2D(path);
  context.save();
  context.translate(x + size / 2, y + size / 2);
  context.scale(size / 34, size / 34);
  context.lineWidth = 1.7;
  context.lineCap = context.lineJoin = 'round';
  for (let i = 0; i < turns; i++) {
    context.save();
    context.rotate((Math.PI * 2 * i) / turns);
    context.translate(-12, -12);
    context.stroke(sign);
    context.restore();
  }
  context.restore();
  // Stone chips, and the paste does not reach everywhere.
  context.fillStyle = PAPER;
  for (let i = 0; i < 26; i++) {
    const along = ((i * 0.618) % 1) * 4;
    const side = Math.floor(along);
    const at = (along % 1) * size;
    const depth = size * 0.006 * (i % 3);
    const [cx, cy] = side === 0 ? [at, depth] : side === 1 ? [size - depth, at] : side === 2 ? [at, size - depth] : [depth, at];
    context.beginPath();
    context.arc(x + cx, y + cy, size * (0.006 + 0.012 * ((i * 0.37) % 1)), 0, Math.PI * 2);
    if (!bare) context.fill();
  }

  if (bare) {
    context.shadowColor = 'rgb(8 9 11 / 0.8)';
    context.shadowBlur = 0.01 * measure;
  }
  context.fillStyle = bare ? PAPER : INK;
  context.textAlign = 'right';
  context.textBaseline = 'alphabetic';
  const words = x - size * 0.24;
  context.font = `500 ${NAME * measure}px "Hon Kiem Display", Georgia, serif`;
  context.fillText(GAME, words, y + size * 0.5);
  context.font = `italic 500 ${LINE * measure}px "Hon Kiem Display", Georgia, serif`;
  context.fillText(line, words, y + size * 0.88);
  context.restore();
}

/** Hands the picture over: to whatever a phone shares with, or as a file. Says whether it went anywhere. */
export async function keep(picture: HTMLCanvasElement, name: string, share: boolean): Promise<boolean> {
  const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, 'image/png'));
  if (!blob) return false;
  const file = new File([blob], `${name}.png`, { type: blob.type });
  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      // He has thought better of it. Anything else, and the file is still there to be had.
      if (error instanceof DOMException && error.name === 'AbortError') return false;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return true;
}
