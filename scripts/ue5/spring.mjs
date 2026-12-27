// Build an uncompressed TGA from the exact procedural RGBA bytes used on the web.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Color, Quaternion, Vector3 } from 'three';
import { createNoiseTexture } from '../../src/render/noise.ts';
import { io } from '../assets/lib.mjs';

const folder = process.argv[2];
const texture = createNoiseTexture();
const { data, width, height } = texture.image;
assert.equal(width, 256);
assert.equal(height, 256);
const file = Buffer.alloc(18 + data.length);
file[2] = 2;
file.writeUInt16LE(width, 12);
file.writeUInt16LE(height, 14);
file[16] = 32;
file[17] = 40;
for (let i = 0; i < data.length; i += 4) {
  file.set([data[i + 2], data[i + 1], data[i], data[i + 3]], i + 18);
}
writeFileSync(join(folder, 'Derived/PondNoise.tga'), file);
texture.dispose();
const scene = readFileSync(join(folder, 'Input/diorama.glb'));
const digest = createHash('sha256').update(scene).digest('hex');
const recipe = JSON.parse(readFileSync(join(folder, 'recipe.json')));
assert.equal(digest, recipe.assets.find(a => a.id === 'diorama').sha256);
const root = (await io.readBinary(new Uint8Array(scene))).getRoot();
const anchors = prefix => root.listNodes().filter(n => n.getName().startsWith(prefix))
  .sort((a, b) => a.getName().localeCompare(b.getName()))
  .map(n => {
    const forward = new Vector3(0, 0, 1).applyQuaternion(new Quaternion(...n.getWorldRotation()));
    return [...n.getWorldTranslation(), Math.atan2(forward.x, forward.z), n.getWorldScale()[0]];
  });
const colors = Object.fromEntries(Object.entries({ Deep: '#071820', Shallow: '#1d4a52',
  Sky: '#2b4058', Key: '#ffdcca', Flame: '#ffc27a', Hemi: '#9db8da', Ground: '#2a2c33',
  Rim: '#ffc9da', Soul: '#5ff0ff' }).map(([k, v]) => [k, new Color(v).toArray()]));
const spring = { colors, lotus: anchors('anchor_lotus_'), reeds: anchors('anchor_reed_'),
  lanterns: anchors('anchor_lantern_'), noise: createHash('sha256').update(data).digest('hex') };
assert.equal(spring.lanterns.length, 12);
writeFileSync(join(folder, 'spring.json'), JSON.stringify(spring) + '\n');
console.log('Spring anchors', spring.lotus.length, spring.reeds.length, spring.lanterns.length, spring.noise);
