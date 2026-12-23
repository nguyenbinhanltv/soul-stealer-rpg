/** Smooth lines through keys, and what rounds their corners. Values are numbers or arrays of numbers. */

/** 0 at a, 1 at b, eased in between. a may be greater than b. */
export function smooth(x, a = 0, b = 1) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Monotone cubic slopes (Fritsch-Butland): the line never overshoots its keys. */
function slopesOf(x, v, rest) {
  const n = x.length;
  if (n === 1) return [0];
  const h = x.slice(1).map((next, i) => next - x[i]);
  const d = h.map((step, i) => (v[i + 1] - v[i]) / step);
  const out = [rest ? 0 : d[0]];
  for (let i = 1; i < n - 1; i++) {
    const w1 = 2 * h[i] + h[i - 1];
    const w2 = h[i] + 2 * h[i - 1];
    out.push(d[i - 1] * d[i] <= 0 ? 0 : (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]));
  }
  return [...out, rest ? 0 : d[n - 2]];
}

/** A line through [x, value] keys. With a period it repeats; otherwise it holds its ends and arrives there at rest. */
export function curve(keys, period = 0) {
  const sorted = keys.map(([x, v]) => [x, Array.isArray(v) ? v : [v]]).sort((a, b) => a[0] - b[0]);
  const points = period ? [...sorted.slice(-2).map(([x, v]) => [x - period, v]), ...sorted, ...sorted.slice(0, 2).map(([x, v]) => [x + period, v])] : sorted;
  const xs = points.map(([x]) => x);
  const values = points.map(([, v]) => v);
  const slopes = values[0].map((_, axis) => slopesOf(xs, values.map((v) => v[axis]), !period));
  return (at) => {
    const x = period ? ((at % period) + period) % period : at;
    if (x <= xs[0]) return [...values[0]];
    if (x >= xs[xs.length - 1]) return [...values[values.length - 1]];
    let i = 0;
    while (xs[i + 1] <= x) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const a = (1 + 2 * t) * (1 - t) ** 2;
    const c = t * (1 - t) ** 2 * h;
    const d = t * t * (t - 1) * h;
    return values[i].map((from, axis) => a * from + (1 - a) * values[i + 1][axis] + c * slopes[axis][i] + d * slopes[axis][i + 1]);
  };
}

const TAPS = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((x) => [x, Math.exp((-x * x) / 2)]);
const TOTAL = TAPS.reduce((sum, [, share]) => sum + share, 0);

/** The same line with every corner rounded over about `width` seconds either way, so that no force on the body jumps. */
export function soften(line, width) {
  if (!width) return line;
  return (t) => {
    const out = line(t).map(() => 0);
    for (const [x, share] of TAPS) line(t + x * width).forEach((v, axis) => (out[axis] += (v * share) / TOTAL));
    return out;
  };
}

/** Rounds a list of samples, one per frame; loops go on where they began. */
export function softenSamples(samples, width, loop) {
  const n = samples.length;
  const reach = Math.ceil(width * 2.5);
  const at = (i) => samples[loop ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i))];
  return samples.map((sample, i) => {
    const out = sample.map(() => 0);
    let total = 0;
    for (let k = -reach; k <= reach; k++) {
      const share = Math.exp((-k * k) / (2 * width * width));
      total += share;
      at(i + k).forEach((v, axis) => (out[axis] += v * share));
    }
    return out.map((v) => v / total);
  });
}

/** A sprung weight that chases one target per frame. Loops run until they repeat; other clips let it come to rest. */
export function lag(targets, loop, stiffness, damping, fps) {
  let value = targets[0];
  let speed = 0;
  let out = [];
  for (let round = 0; round < (loop ? 4 : 1); round++) {
    out = targets.map((target) => {
      for (let i = 0; i < 4; i++) {
        speed += ((target - value) * stiffness - speed * damping) / (fps * 4);
        value += speed / (fps * 4);
      }
      return value;
    });
  }
  return loop ? out : out.map((v, i) => v + (targets[i] - v) * smooth(i / (out.length - 1), 0.7, 1));
}
