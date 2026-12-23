/**
 * Writes the clips as VRM animations, for the studio's Character workshop.
 *
 *   node scripts/ronin/vrma.mjs OUTDIR [clip ...]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allClips } from './clips.mjs';
import { JOINTS, NAMES, PARENT } from './skeleton.mjs';
import { FPS } from './stance.mjs';

export function vrma(name, { poses, seconds }) {
  const chunks = [];
  const views = [];
  const accessors = [];
  let offset = 0;
  const put = (values, type, extra = {}) => {
    const bytes = Buffer.from(new Float32Array(values).buffer);
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
    chunks.push(bytes);
    offset += bytes.length;
    accessors.push({ bufferView: views.length - 1, componentType: 5126, count: values.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], type, ...extra });
    return accessors.length - 1;
  };
  const nodes = NAMES.map((n) => {
    const children = NAMES.flatMap((child, i) => (PARENT[child] === n ? [i] : []));
    const at = PARENT[n] ? JOINTS[n].clone().sub(JOINTS[PARENT[n]]) : JOINTS[n];
    return { name: n, translation: at.toArray(), ...(children.length && { children }) };
  });
  const times = poses.map((_, i) => Math.min(seconds, i / FPS));
  const input = put(times, 'SCALAR', { min: [0], max: [times.at(-1)] });
  const samplers = [];
  const channels = [];
  const track = (node, path, output) => {
    samplers.push({ input, output, interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node, path } });
  };
  NAMES.forEach((n, i) => {
    let last = null;
    const values = poses.flatMap(({ spin }) => {
      const q = PARENT[n] ? spin[PARENT[n]].clone().invert().multiply(spin[n]) : spin[n].clone();
      if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      last = q;
      return q.toArray();
    });
    track(i, 'rotation', put(values, 'VEC4'));
  });
  track(0, 'translation', put(poses.flatMap(({ place }) => place.hips.toArray()), 'VEC3'));
  const humanBones = Object.fromEntries(NAMES.map((n, i) => [n, { node: i }]));
  const json = {
    asset: { version: '2.0', generator: 'Hồn Kiếm' },
    extensionsUsed: ['VRMC_vrm_animation'],
    extensions: { VRMC_vrm_animation: { specVersion: '1.0', humanoid: { humanBones } } },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    animations: [{ name, channels, samplers }],
    buffers: [{ byteLength: offset }],
    bufferViews: views,
    accessors,
  };
  const text = Buffer.from(JSON.stringify(json));
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const body = Buffer.concat(chunks);
  const word = (...values) => Buffer.from(new Uint32Array(values).buffer);
  return Buffer.concat([word(0x46546c67, 2, 28 + head.length + body.length, head.length, 0x4e4f534a), head, word(body.length, 0x004e4942), body]);
}

if (process.argv[1]?.endsWith('vrma.mjs')) {
  const [out, ...only] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  for (const [name, clip] of Object.entries(allClips(only))) {
    writeFileSync(join(out, `${name}.vrma`), vrma(name, clip));
    console.log(`${name.padEnd(11)} ${clip.seconds.toFixed(3)} s  ${String(clip.poses.length).padStart(3)} frames  legs at most ${(clip.stretch * 100).toFixed(1)} % straight`);
  }
}
