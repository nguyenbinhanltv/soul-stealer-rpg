/** Writes a clip onto the bones of a figure. */
import { Quaternion } from 'three';
import { dress } from '../ronin/dress.mjs';
import { BONE } from '../ronin/names.mjs';
import { NAMES, PARENT } from '../ronin/skeleton.mjs';
import { FPS } from '../ronin/stance.mjs';

/** Half an angle in radians. The game leaves out what is never but at rest, and then the bone would keep the turn that the clip before gave it. */
const LEAST = 0.003;

/** `loose` holds what comes off in a clip: for a bone of its own, frame by frame, where it is seen from the bone it hangs on. */
export function animate({ doc, buffer, bones, hat, calling }, name, clip) {
  const { poses, seconds } = clip;
  const animation = doc.createAnimation(name);
  const input = doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(poses, (_, i) => Math.min(seconds, i / FPS))).setBuffer(buffer);
  const track = (bone, path, type, values) => {
    const output = doc.createAccessor().setType(type).setArray(Float32Array.from(values)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(bones[bone]).setTargetPath(path).setSampler(sampler));
  };
  const turns = (bone, list) => {
    let last = null;
    track(bone, 'rotation', 'VEC4', list.flatMap((turn) => {
      const q = turn.clone().normalize();
      if (Math.hypot(q.x, q.y, q.z) < 0.002) q.set(LEAST, 0, 0, 1).normalize();
      if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      last = q;
      return q.toArray();
    }));
  };
  for (const joint of NAMES) {
    turns(BONE[joint], poses.map(({ spin }) => (PARENT[joint] ? new Quaternion().copy(spin[PARENT[joint]]).invert().multiply(spin[joint]) : spin[joint].clone())));
  }
  track('hips', 'translation', 'VEC3', poses.flatMap(({ place }) => place.hips.toArray()));
  if (calling === 'sword') {
    const gear = dress(clip, hat);
    turns('socket_hat', gear.map((one) => one.hat.turn));
    track('socket_hat', 'translation', 'VEC3', gear.flatMap((one) => one.hat.at.toArray()));
    turns('socket_sheath', gear.map(({ sheath }) => sheath.turn));
  }
  for (const [bone, list] of Object.entries(clip.loose ?? {})) {
    turns(bone, list.map(({ turn }) => turn));
    track(bone, 'translation', 'VEC3', list.flatMap(({ at }) => at.toArray()));
  }
}
