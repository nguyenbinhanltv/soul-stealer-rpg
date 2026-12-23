/** One small tileable noise texture, generated at load and shared by every shader that needs grain. */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

const SIZE = 256;

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 974711);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Gradient noise that repeats every `period` cells, roughly -0.7 to 0.7. */
function gradientNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const corner = (i: number, j: number) => {
    const angle = hash((x0 + i) % period, (y0 + j) % period, seed) * Math.PI * 2;
    return Math.cos(angle) * (fx - i) + Math.sin(angle) * (fy - j);
  };
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const top = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * sx;
  const bottom = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * sx;
  return top + (bottom - top) * sy;
}

/** Distance to the nearest feature point, repeating every `period` cells. */
function cellNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  let best = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = (x0 + i + period) % period;
      const cy = (y0 + j + period) % period;
      const dx = x0 + i + hash(cx, cy, seed) - x;
      const dy = y0 + j + hash(cx, cy, seed + 1) - y;
      best = Math.min(best, dx * dx + dy * dy);
    }
  }
  return Math.min(1, Math.sqrt(best));
}

/**
 * R fractal noise, G cell distance, BA slope of R (0.5 = flat).
 * The caller owns the texture and must dispose it.
 */
export function createNoiseTexture(): DataTexture {
  const height = new Float32Array(SIZE * SIZE);
  let low = Infinity;
  let high = -Infinity;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      let amp = 0.5;
      for (let o = 0; o < 5; o++) {
        sum += amp * gradientNoise(x / SIZE, y / SIZE, 5 << o, o * 17 + 3);
        amp *= 0.52;
      }
      height[y * SIZE + x] = sum;
      low = Math.min(low, sum);
      high = Math.max(high, sum);
    }
  }
  for (let i = 0; i < height.length; i++) height[i] = (height[i] - low) / (high - low);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const dx = height[y * SIZE + ((x + 1) % SIZE)] - height[y * SIZE + ((x + SIZE - 1) % SIZE)];
      const dy = height[((y + 1) % SIZE) * SIZE + x] - height[((y + SIZE - 1) % SIZE) * SIZE + x];
      data[i * 4] = height[i] * 255;
      data[i * 4 + 1] = cellNoise(x / SIZE, y / SIZE, 8, 91) * 255;
      data[i * 4 + 2] = Math.max(0, Math.min(255, 127.5 + dx * 1000));
      data[i * 4 + 3] = Math.max(0, Math.min(255, 127.5 + dy * 1000));
    }
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  texture.name = 'noise';
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}
