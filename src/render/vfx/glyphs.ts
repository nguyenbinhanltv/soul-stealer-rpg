/** The ten digits and a star on one small texture: red holds the face, green the face with its outline. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import fontUrl from '@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-800-normal.woff2?url';

export const CELL_WIDTH = 100;
export const CELL_HEIGHT = 128;
/** Cells of the texture; the star is in the last one. */
export const CELLS = 11;
export const STAR = 10;
const SIZE = 104;
/** The page itself only loads the lighter cuts, and not under this name. */
const FAMILY = 'Be Vietnam Pro Digits';
const FONT = `800 ${SIZE}px "${FAMILY}", "Be Vietnam Pro", sans-serif`;
const OUTLINE = 17;
/** Half its height in pixels, how slender its rays are, and the room it takes, as a share of the cell height. */
const STAR_SIZE = 38;
const STAR_WAIST = 0.36;
const STAR_ADVANCE = 0.52;

export interface Glyphs {
  readonly texture: CanvasTexture;
  /** Step to the next digit, as a share of the cell height. */
  readonly advance: Float32Array;
  dispose(): void;
}

export function createGlyphs(): Glyphs {
  const canvas = document.createElement('canvas');
  canvas.width = CELL_WIDTH * CELLS;
  canvas.height = CELL_HEIGHT;
  const g = canvas.getContext('2d')!;
  const advance = new Float32Array(CELLS);
  advance[STAR] = STAR_ADVANCE;
  const texture = new CanvasTexture(canvas);
  texture.name = 'vfx.glyphs';
  texture.colorSpace = NoColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  let disposed = false;

  const draw = () => {
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.font = FONT;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = OUTLINE;
    // Adding the passes keeps each channel's own soft edge.
    g.globalCompositeOperation = 'lighter';
    for (let digit = 0; digit < 10; digit++) {
      const text = String(digit);
      const x = (digit + 0.5) * CELL_WIDTH;
      const { width, actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = g.measureText(text);
      const y = (CELL_HEIGHT + ascent - descent) / 2;
      g.strokeStyle = g.fillStyle = '#0f0';
      g.strokeText(text, x, y);
      g.fillText(text, x, y);
      g.fillStyle = '#f00';
      g.fillText(text, x, y);
      advance[digit] = (width + 3) / CELL_HEIGHT;
    }
    const star = new Path2D();
    for (let corner = 0; corner < 8; corner++) {
      const reach = corner % 2 ? STAR_SIZE * STAR_WAIST * Math.SQRT2 : STAR_SIZE;
      const angle = (corner * Math.PI) / 4;
      star.lineTo((STAR + 0.5) * CELL_WIDTH + Math.sin(angle) * reach, CELL_HEIGHT / 2 - Math.cos(angle) * reach);
    }
    star.closePath();
    g.strokeStyle = g.fillStyle = '#0f0';
    g.stroke(star);
    g.fill(star);
    g.fillStyle = '#f00';
    g.fill(star);
    texture.needsUpdate = true;
  };

  // A fallback face now, the real one as soon as it is here. Without it the fallback simply stays.
  draw();
  const face = new FontFace(FAMILY, `url(${fontUrl})`, { weight: '800' });
  face.load().then(
    () => {
      if (disposed) return;
      document.fonts.add(face);
      draw();
      // Only the texture needs it.
      document.fonts.delete(face);
    },
    () => {},
  );

  return {
    texture,
    advance,
    dispose() {
      disposed = true;
      texture.dispose();
    },
  };
}
