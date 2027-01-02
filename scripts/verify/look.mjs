/** The look of the maps in numbers, and how far it may wander from what judges who did not know the builds have approved. */

/** Of a picture, in the page: how light it is, how far light and dark lie apart, and how hard its edges are. All of it out of 255. */
export const lookOf = async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  const w = 640, h = Math.round((w * image.height) / image.width);
  const plain = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  plain.drawImage(image, 0, 0, w, h);
  const { data } = plain.getImageData(0, 0, w, h);
  const light = new Float32Array(w * h);
  for (let i = 0; i < light.length; i++) light[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const bright = light.reduce((a, b) => a + b, 0) / light.length;
  const contrast = Math.sqrt(light.reduce((a, b) => a + (b - bright) ** 2, 0) / light.length);
  let edges = 0;
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const i = y * w + x;
      edges += Math.abs(light[i] - light[i - 1]) + Math.abs(light[i] - light[i - w]);
    }
  return { bright: +bright.toFixed(2), contrast: +contrast.toFixed(2), edges: +(edges / (w * h)).toFixed(2) };
};

/** One kind of scene alone may change by so much, and all of them together by less: many small steps the same way are one large one. */
export const BOUNDS = { bright: { one: 0.1, all: 0.04 }, contrast: { one: 0.12, all: 0.05 }, edges: { one: 0.15, all: 0.06 } };
const NUMBERS = Object.keys(BOUNDS);

/** The mean of every kind of scene. The name of a scene is `<kind>.<number>`. */
export function kinds(rows) {
  const found = {};
  for (const { name, look } of rows) (found[name.split('.')[0]] ??= []).push(look);
  const mean = (looks, k) => +(looks.reduce((sum, look) => sum + look[k], 0) / looks.length).toFixed(2);
  return Object.fromEntries(Object.entries(found).map(([kind, looks]) => [kind, Object.fromEntries(NUMBERS.map((k) => [k, mean(looks, k)]))]));
}

/** What has wandered too far, in words. Nothing if all is well. */
export function wandered(approved, now) {
  const names = Object.keys(approved),
    both = names.filter((kind) => now[kind]),
    found = names.filter((kind) => !now[kind]).map((kind) => `${kind}: no picture of it`);
  const percent = (x) => `${(100 * x).toFixed(1)} %`;
  for (const number of NUMBERS) {
    const { one, all } = BOUNDS[number];
    const steps = both.map((kind) => now[kind][number] / approved[kind][number] - 1);
    steps.forEach((step, i) => Math.abs(step) > one && found.push(`${both[i]}: ${number} ${percent(step)}, and ${percent(one)} are allowed`));
    const mean = steps.reduce((a, b) => a + b, 0) / (steps.length || 1);
    if (Math.abs(mean) > all) found.push(`all kinds: ${number} ${percent(mean)} on average, and ${percent(all)} are allowed`);
  }
  return found;
}
