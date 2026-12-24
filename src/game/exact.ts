/**
 * Maths that comes to the same number in every browser. The server plays a run again to see whether it is true
 * (replay.ts), and one digit of difference is enough for two runs to part.
 *
 * + - * / and the square root are the same everywhere. sin, cos, atan2, exp and powers are not: browsers disagree
 * in the last digit. So they are built here out of what is the same. The polynomials are those of fdlibm.
 *
 * Every file of the simulation that does maths imports `Math` from here, and nothing in it uses `**`.
 * tests/exact.test.ts sees to that.
 */
const native = globalThis.Math;
const { abs, floor, round, sqrt } = native;

const { PI } = native;
const HALF_PI = PI / 2;
/** Half of pi in three parts, so that taking away many of them loses nothing. */
const TURNS = 0.6366197723675814;
const PART_1 = 1.5707963267341256;
const PART_2 = 6.077100506303966e-11;
const PART_3 = 2.0222662487959506e-21;

/** Sine and cosine up to an eighth of a turn, where the polynomials hold. */
function smallSin(x: number): number {
  const z = x * x;
  return x + x * z * (-0.16666666666666632 + z * (0.00833333333332249 + z * (-0.0001984126982985795 + z * (2.7557313707070068e-6 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10)))));
}
function smallCos(x: number): number {
  const z = x * x;
  return 1 - z / 2 + z * z * (0.0416666666666666 + z * (-0.001388888888887411 + z * (0.00002480158728947673 + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11)))));
}

/** `quarters` more quarters of a turn than the angle says: a cosine is a sine that is one ahead. */
function wave(x: number, quarters: number): number {
  const turns = round(x * TURNS);
  const rest = x - turns * PART_1 - turns * PART_2 - turns * PART_3;
  // An angle that is not finite has no rest, and what comes out is not a number either.
  const quarter = (turns + quarters) & 3;
  const size = quarter & 1 ? smallCos(rest) : smallSin(rest);
  return quarter & 2 ? -size : size;
}

const sin = (x: number): number => wave(x, 0);
const cos = (x: number): number => wave(x, 1);

/** For 0 and above. */
function smallAtan(x: number): number {
  let base = 0;
  let t = x;
  if (x >= 2.4375) {
    base = HALF_PI;
    t = -1 / x;
  } else if (x >= 1.1875) {
    base = 0.982793723247329;
    t = (x - 1.5) / (1 + 1.5 * x);
  } else if (x >= 0.6875) {
    base = PI / 4;
    t = (x - 1) / (x + 1);
  } else if (x >= 0.4375) {
    base = 0.4636476090008061;
    t = (2 * x - 1) / (2 + x);
  }
  const z = t * t;
  const w = z * z;
  const odd = z * (0.3333333333333293 + w * (0.14285714272503466 + w * (0.09090887133436507 + w * (0.06661073137387531 + w * (0.049768779946159324 + w * 0.016285820115365782)))));
  const even = w * (-0.19999999999876483 + w * (-0.11111110405462356 + w * (-0.0769187620504483 + w * (-0.058335701337905735 + w * -0.036531572744216916))));
  return base + (t - t * (odd + even));
}

function atan2(y: number, x: number): number {
  // Which side of zero a zero is on makes no difference here: straight back is always half a turn to the left.
  if (y === 0) return x < 0 ? PI : 0;
  if (x === 0) return y > 0 ? HALF_PI : -HALF_PI;
  const angle = smallAtan(abs(y / x));
  const upper = x > 0 ? angle : PI - angle;
  return y > 0 ? upper : -upper;
}

const asin = (x: number): number => atan2(x, sqrt((1 - x) * (1 + x)));
const acos = (x: number): number => atan2(sqrt((1 - x) * (1 + x)), x);

/** A whole power, by squaring. */
function whole(base: number, exponent: number): number {
  let result = 1;
  let square = base;
  for (let left = abs(exponent); left > 0; left = floor(left / 2)) {
    if (left % 2 === 1) result *= square;
    square *= square;
  }
  return exponent < 0 ? 1 / result : result;
}

const LN2_HIGH = 0.6931471803691238;
const LN2_LOW = 1.9082149292705877e-10;

function exp(x: number): number {
  if (!(x > -745)) return x !== x ? x : 0;
  if (x > 709.78) return Infinity;
  const doublings = round(x * 1.4426950408889634);
  const high = x - doublings * LN2_HIGH;
  const low = doublings * LN2_LOW;
  const rest = high - low;
  const z = rest * rest;
  const c = rest - z * (0.16666666666666602 + z * (-0.0027777777777015593 + z * (0.00006613756321437934 + z * (-0.0000016533902205465252 + z * 4.1381367970572385e-8))));
  return (1 - (low - (rest * c) / (2 - c) - high)) * whole(2, doublings);
}

/** Of a number above zero. */
function log(x: number): number {
  let doublings = 0;
  let f = x;
  for (; f > 1.4142135623730951; doublings++) f /= 2;
  for (; f < 0.7071067811865476; doublings--) f *= 2;
  f -= 1;
  const s = f / (2 + f);
  const z = s * s;
  const r = z * (0.6666666666666735 + z * (0.3999999999940942 + z * (0.2857142874366239 + z * (0.22222198432149784 + z * (0.1818357216161805 + z * (0.15313837699209373 + z * 0.14798198605116586))))));
  const half = (f * f) / 2;
  return doublings * LN2_HIGH - (half - (s * (half + r) + doublings * LN2_LOW) - f);
}

/** `base` is 0 or more, unless the exponent is a whole number. */
function pow(base: number, exponent: number): number {
  if (exponent === floor(exponent) && abs(exponent) <= 1024) return whole(base, exponent);
  if (base === 0) return exponent > 0 ? 0 : Infinity;
  return base > 0 && base < Infinity ? exp(exponent * log(base)) : NaN;
}

export const Math = Object.freeze({
  PI,
  abs,
  acos,
  asin,
  atan2,
  ceil: native.ceil,
  cos,
  exp,
  floor,
  imul: native.imul,
  max: native.max,
  min: native.min,
  pow,
  round,
  sign: native.sign,
  sin,
  sqrt,
  trunc: native.trunc,
});
