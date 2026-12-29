import type { Effect, Frame, Motion } from './protocol';

/** Names, area state and keyframes stay JSON. Frequent motion/effect rows use big-endian integers. Version 3 adds a third kind of
 * row behind those: what an event has to say about its skill. A frame without any is the same in both versions. */
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const motionBytes = 23,
  effectBytes = 14,
  skillBytes = 13,
  prefix = 8;
const kinds: Effect['type'][] = ['hit', 'heal', 'cast', 'parry', 'dash', 'soul', 'swing', 'fall', 'death', 'bolt'];
kinds.push('rush', 'palm', 'ascend', 'pulse', 'fade', 'shield', 'broken', 'act');
/** For somebody who has no number, because he is out of sight. */
const nobody = 0xffff;
const families: Effect['family'][] = [undefined, 'slash', 'pierce', 'crush'];
/** Who did it and the shape of a blow take the bits that the kind and the flags leave free, so a swordsman's are as before. */
const doers: Effect['by'][] = [undefined, 'fist', 'seal'];
const shapes: Effect['form'][] = [undefined, 'narrow', 'wide'];
type Header = Omit<Frame, 'motion' | 'events'> & { animations: string[]; rivals?: number[]; skills?: string[]; told?: number };

export function encodeFrame(frame: Frame): Uint8Array | string {
  const { motion, events, ...fields } = frame;
  // Preserve exact tick values in an exceptionally long-running world.
  if (frame.tick >= 0xffff0000 || motion.length > 65535 || events.length > 65535) return JSON.stringify(frame);
  const animations = [...new Set(motion.map((row) => row[5]))];
  // Only a match needs side hints. Leave every shared 14-byte row and the source identities alone.
  const rivals = events.some(e => e.hostile) ? events.flatMap((e, i) => e.hostile ? [i] : []) : undefined;
  const told = events.flatMap((e, i) => (e.skill ? [i] : []));
  const skills = told.length ? [...new Set(told.map((i) => events[i].skill!))] : undefined;
  const head = encoder.encode(JSON.stringify({ ...fields, animations, rivals, skills, told: skills && told.length }));
  const bytes = new Uint8Array(
    prefix + head.byteLength + motion.length * motionBytes + events.length * effectBytes + told.length * skillBytes,
  );
  const v = new DataView(bytes.buffer);
  v.setUint32(0, head.length);
  v.setUint16(4, motion.length);
  v.setUint16(6, events.length);
  bytes.set(head, prefix);
  let i = prefix + head.length;
  for (const [slot, x, z, face, hp, anim, until, warn, radius] of motion) {
    v.setUint16(i, slot);
    v.setInt16(i + 2, x);
    v.setInt16(i + 4, z);
    v.setInt16(i + 6, face);
    v.setUint32(i + 8, hp);
    v.setUint8(i + 12, animations.indexOf(anim));
    v.setUint32(i + 13, until);
    v.setUint32(i + 17, warn);
    v.setUint16(i + 21, Math.round(radius * 100));
    i += motionBytes;
  }
  for (const e of events) {
    v.setUint8(i, kinds.indexOf(e.type) | (doers.indexOf(e.by) << 5) | (e.chained ? 128 : 0));
    v.setUint8(
      i + 1,
      families.indexOf(e.family) | (e.to ? 4 : 0) | (e.remote ? 8 : 0) | (e.hurt ? 16 : 0) |
        (shapes.indexOf(e.form) << 5) | (e.evaded ? 128 : 0),
    );
    v.setInt16(i + 2, Math.round(e.x * 100));
    v.setInt16(i + 4, Math.round(e.z * 100));
    v.setInt32(i + 6, e.amount ?? -1);
    if (e.to) {
      v.setInt16(i + 10, Math.round(e.to.x * 100));
      v.setInt16(i + 12, Math.round(e.to.z * 100));
    }
    i += effectBytes;
  }
  for (const index of told) {
    const { skill, who = nobody, began = 0, ring = 0, radius = 0 } = events[index];
    v.setUint16(i, index);
    v.setUint8(i + 2, skills!.indexOf(skill!));
    v.setUint16(i + 3, who);
    v.setUint32(i + 5, began);
    v.setUint16(i + 9, ring);
    v.setUint16(i + 11, Math.round(radius * 100));
    i += skillBytes;
  }
  return bytes;
}
export function decodeFrame(bytes: Uint8Array): Frame {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const head = v.getUint32(0),
    n = v.getUint16(4),
    k = v.getUint16(6);
  let i = prefix + head;
  const rows = bytes.byteLength - i - motionBytes * n - effectBytes * k;
  if (rows < 0) throw Error('Invalid world frame');
  const { animations, rivals, skills, told = 0, ...fields } = JSON.parse(decoder.decode(bytes.subarray(prefix, i))) as Header;
  if (rows !== skillBytes * told) throw Error('Invalid world frame');
  const motion: Motion[] = [],
    events: Effect[] = [];
  for (let j = 0; j < n; j++, i += motionBytes) {
    motion.push([
      v.getUint16(i),
      v.getInt16(i + 2),
      v.getInt16(i + 4),
      v.getInt16(i + 6),
      v.getUint32(i + 8),
      animations[v.getUint8(i + 12)],
      v.getUint32(i + 13),
      v.getUint32(i + 17),
      v.getUint16(i + 21) / 100,
    ]);
  }
  for (let j = 0; j < k; j++, i += effectBytes) {
    const kind = v.getUint8(i),
      flags = v.getUint8(i + 1),
      amount = v.getInt32(i + 6);
    const e: Effect = { type: kinds[kind & 31], x: v.getInt16(i + 2) / 100, z: v.getInt16(i + 4) / 100 };
    if (amount >= 0) e.amount = amount;
    if (flags & 3) e.family = families[flags & 3];
    if (flags & 8) e.remote = true;
    if (flags & 16) e.hurt = true;
    if (flags & 128) e.evaded = true;
    if (kind & 96) e.by = doers[(kind >> 5) & 3];
    if (kind & 128) e.chained = true;
    if (flags & 96) e.form = shapes[(flags >> 5) & 3];
    if (flags & 4) e.to = { x: v.getInt16(i + 10) / 100, z: v.getInt16(i + 12) / 100 };
    events.push(e);
  }
  for (let j = 0; j < told; j++, i += skillBytes) {
    const e = events[v.getUint16(i)],
      skill = skills?.[v.getUint8(i + 2)];
    if (!e || !skill) throw Error('Invalid world frame');
    const who = v.getUint16(i + 3),
      ring = v.getUint16(i + 9);
    Object.assign(e, { skill, began: v.getUint32(i + 5) });
    if (who !== nobody) e.who = who;
    if (ring) Object.assign(e, { ring, radius: v.getUint16(i + 11) / 100 });
  }
  if (rivals) for (const index of rivals) if (events[index]) events[index].hostile = true;
  return { ...fields, motion, events };
}
