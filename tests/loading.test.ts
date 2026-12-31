import { Group, Mesh, MeshBasicMaterial, Texture } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { LoadedAssets } from '../src/render/assets';
import type { AssetName } from '../src/render/contracts';
import { STAND_IN } from '../src/render/figures';
import { LATE_MODELS, ON_CALL } from '../src/render/late';

const manifest = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'));
const names = Object.keys(manifest.assets);
const assets = Object.fromEntries(names.map((name) => [name, { file: name + '.glb', sha256: '123456789abcdef0', bytes: 2 }]));
const model = () => ({ scene: new Group() }) as GLTF;

function mockFiles(length = 2) {
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    requests.push(url);
    return url.endsWith('manifest.json') ? Response.json({ assets }) : new Response(new Uint8Array(length));
  });
  vi.spyOn(GLTFLoader.prototype, 'parseAsync').mockImplementation(async () => model());
  return requests;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('counts decoded bytes once and requests each versioned model in the right stage', async () => {
  const requests = mockFiles();
  const progress: number[] = [];
  const signal = new AbortController().signal;
  const library = await LoadedAssets.load('/', (n) => progress.push(n), signal);
  // The page opens with one of those who come only when they are called.
  const called = ON_CALL.filter((name) => name !== STAND_IN);
  const initial = names.length - LATE_MODELS.length - called.length;
  expect(progress).toEqual(Array.from({ length: initial }, (_, i) => (i + 1) / initial));
  expect(requests).toHaveLength(1 + initial);
  for (const name of [...LATE_MODELS, ...called]) expect(requests).not.toContain(`/assets/${name}.glb?v=123456789abc`);
  await library.loadLate(signal);
  await library.loadLate(signal);
  // Nobody who stays at the pond pays for a fighter of the open world.
  for (const name of called) expect(library.has(name)).toBe(false);
  expect(requests.length).toBe(names.length + 1 - called.length);
  await library.loadLate(signal, undefined, called);
  for (const name of called) expect(library.has(name)).toBe(true);
  expect(new Set(requests).size).toBe(names.length + 1);
  expect(requests.length).toBe(names.length + 1);
  for (const name of names) expect(requests).toContain(`/assets/${name}.glb?v=123456789abc`);
  library.dispose();
});

it.each([1, 3])('rejects a %i-byte payload when two bytes were advertised', async (n) => {
  mockFiles(n);
  await expect(LoadedAssets.load('/', () => {}, new AbortController().signal)).rejects.toThrow(/incomplete|exceeds/);
  expect(GLTFLoader.prototype.parseAsync).not.toHaveBeenCalled();
});

it('closes a bitmap returned by a decoder after disposal', async () => {
  mockFiles();
  const controller = new AbortController();
  const library = await LoadedAssets.load('/', () => {}, controller.signal);
  const close = vi.fn();
  const late = model();
  late.scene.add(new Mesh(undefined, new MeshBasicMaterial({ map: new Texture({ close } as unknown as ImageBitmap) })));
  vi.mocked(GLTFLoader.prototype.parseAsync).mockImplementationOnce(async () => {
    controller.abort();
    library.dispose();
    return late;
  });
  await expect(library.loadLate(controller.signal)).rejects.toThrow();
  expect(close).toHaveBeenCalledTimes(1);
});

it('falls back to original files if compact models cannot decode', async () => {
  mockFiles();
  vi.stubGlobal('location', { search: '?meshopt' });
  const files: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    files.push(url);
    if (url.endsWith('packed.json')) return Response.json({ assets: Object.fromEntries(names.map(n => [n, { ...assets[n], file: 'packed/' + n + '.glb' }])) });
    if (url.endsWith('manifest.json')) return Response.json({ assets });
    return new Response(new Uint8Array(url.includes('/packed/') ? 1 : 2));
  });
  const library = await LoadedAssets.load('/', () => {}, new AbortController().signal);
  expect(files.some(f => f.includes('/packed/'))).toBe(true);
  expect(files.some(f => f.includes(`/assets/${STAND_IN}.glb`))).toBe(true);
  library.dispose();
});

/** Every model has one picture. It says how large it is, and whether it is closed. */
function mockPictures() {
  mockFiles();
  const bitmap = (width: number) => ({ width, height: width, close: vi.fn() }) as unknown as ImageBitmap;
  vi.stubGlobal('createImageBitmap', async (_: unknown, { resizeWidth }: ImageBitmapOptions) => bitmap(resizeWidth ?? 2048));
  vi.mocked(GLTFLoader.prototype.parseAsync).mockImplementation(async () => {
    const it = model();
    const map = new Texture(bitmap(2048));
    map.userData.packed = new Blob();
    const mesh = new Mesh(undefined, new MeshBasicMaterial({ map }));
    mesh.name = 'body';
    it.scene.add(mesh);
    return it;
  });
}
const pictureOf = (library: LoadedAssets, name: AssetName) => (library.parts(name, 'body')[0].material as unknown as MeshBasicMaterial).map!;
const widthOf = (library: LoadedAssets, name: AssetName) => (pictureOf(library, name).image as ImageBitmap).width;

it('has the pictures of the models at half their size, also of those that come later, and gives their size back', async () => {
  mockPictures();
  const { signal } = new AbortController();
  const library = await LoadedAssets.load('/', () => {}, signal);
  const whole = pictureOf(library, STAND_IN).image as ImageBitmap;
  const gone = vi.fn();
  pictureOf(library, STAND_IN).addEventListener('dispose', gone);
  await library.setSmall(true);
  await library.loadLate(signal, undefined, ['fist-m']);
  expect(widthOf(library, STAND_IN)).toBe(1024);
  expect(widthOf(library, 'fist-m')).toBe(1024);
  // The marks of the brush are seen large.
  expect(widthOf(library, 'brush')).toBe(2048);
  // The card has to make room of another size, and the old picture may not stay in memory.
  expect(gone).toHaveBeenCalledTimes(1);
  expect(whole.close).toHaveBeenCalledTimes(1);
  await library.setSmall(false);
  expect(widthOf(library, STAND_IN)).toBe(2048);
  // Who changes his mind before it is done gets what he wanted last.
  await Promise.all([library.setSmall(true), library.setSmall(false)]);
  expect(widthOf(library, 'fist-m')).toBe(2048);
  library.dispose();
});

it.each([
  [true, 2048],
  [false, 1024],
])('has the right size of picture for a model that arrives while the level changes (small before: %s)', async (small, width) => {
  mockPictures();
  const { signal } = new AbortController();
  const library = await LoadedAssets.load('/', () => {}, signal);
  await library.setSmall(true);
  // The first picture of the late model waits until the player has made up his mind.
  let reached = () => {},
    go = () => {};
  const halving = new Promise<void>((ok) => (reached = ok)),
    decided = new Promise<void>((ok) => (go = ok)),
    decode = globalThis.createImageBitmap as unknown as (...what: unknown[]) => Promise<ImageBitmap>,
    made: ImageBitmap[] = [];
  let held = true;
  vi.stubGlobal('createImageBitmap', async (...what: unknown[]) => {
    if (held) {
      held = false;
      reached();
      await decided;
    }
    const picture = await decode(...what);
    made.push(picture);
    return picture;
  });
  const late = library.loadLate(signal, undefined, ['fist-m']);
  await halving;
  await library.setSmall(false);
  if (!small) await library.setSmall(true);
  go();
  await late;
  expect(widthOf(library, 'fist-m')).toBe(width);
  // Whatever is not shown is closed.
  const kept = pictureOf(library, 'fist-m').image;
  expect(vi.mocked((kept as ImageBitmap).close)).not.toHaveBeenCalled();
  library.dispose();
  for (const picture of made) expect(picture.close).toHaveBeenCalled();
});

it('lets go of a model and fetches it again when it is asked for', async () => {
  mockPictures();
  const { signal } = new AbortController();
  const library = await LoadedAssets.load('/', () => {}, signal);
  await library.loadLate(signal, undefined, ['fist-m']);
  const { image } = pictureOf(library, 'fist-m');
  library.drop('fist-m');
  library.drop('fist-m');
  expect(library.has('fist-m')).toBe(false);
  expect((image as ImageBitmap).close).toHaveBeenCalledTimes(1);
  await library.loadLate(signal, undefined, ['fist-m']);
  expect(library.has('fist-m')).toBe(true);
  library.dispose();
});

it('keeps the first of two that come of the same model, for it may be drawn already', async () => {
  mockPictures();
  const { signal } = new AbortController();
  const library = await LoadedAssets.load('/', () => {}, signal);
  const parsed: GLTF[] = [],
    parse = vi.mocked(GLTFLoader.prototype.parseAsync).getMockImplementation()!;
  vi.mocked(GLTFLoader.prototype.parseAsync).mockImplementation(async function (this: GLTFLoader, ...what) {
    const it = await parse.apply(this, what);
    parsed.push(it);
    return it;
  });
  await Promise.all([library.loadLate(signal, undefined, ['fist-m']), library.loadLate(signal, undefined, ['fist-m'])]);
  const pictures = parsed.map(({ scene }) => ((scene.children[0] as Mesh).material as MeshBasicMaterial).map!.image as ImageBitmap),
    kept = pictureOf(library, 'fist-m').image as ImageBitmap;
  expect(pictures).toHaveLength(2);
  expect(pictures.map((p) => [p === kept, vi.mocked(p.close).mock.calls.length])).toEqual([
    [true, 0],
    [false, 1],
  ]);
  library.dispose();
});
