/** Measures how far a walking clip carries its feet, so that playback can keep up with the ground. */
import { AnimationMixer, Vector3, type AnimationClip, type Object3D } from 'three';

const SAMPLES = 40;
/** A foot this close to its lowest point counts as standing. With more, the moments before it lands would slow it down. */
const PLANTED = 0.012;

/** What a figure stands on: the balls of its feet, or its ankles if its feet do not bend. */
export const feetOf = (model: Object3D): Object3D[] => ['L', 'R'].map((side) => (model.getObjectByName(`toes_${side}`) ?? model.getObjectByName(`foot_${side}`))!);

/** Metres of ground covered by one cycle, or 0 if the feet never push. The model must stand at the origin. */
export function strideOf(model: Object3D, clip: AnimationClip, feet: readonly Object3D[]): number {
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).play();
  const at = new Vector3();
  const paths = feet.map(() => [] as { y: number; z: number }[]);
  for (let i = 0; i < SAMPLES; i++) {
    action.time = (i / SAMPLES) * clip.duration;
    mixer.update(0);
    model.updateMatrixWorld(true);
    feet.forEach((foot, f) => {
      at.setFromMatrixPosition(foot.matrixWorld);
      paths[f].push({ y: at.y, z: at.z });
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(model);

  // While it stands, a foot slides back exactly as fast as the body moves forward.
  let way = 0;
  let steps = 0;
  for (const path of paths) {
    const low = Math.min(...path.map((p) => p.y)) + PLANTED;
    path.forEach((here, i) => {
      const next = path[(i + 1) % SAMPLES];
      if (here.y > low || next.y > low) return;
      way += here.z - next.z;
      steps++;
    });
  }
  return steps > 0 ? Math.max(0, (way / steps) * SAMPLES) : 0;
}
