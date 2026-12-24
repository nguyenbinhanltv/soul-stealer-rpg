/** Linh Hạc, the spirit crane: hangs on the wind while it can, beats its wings when it has to, and folds them when it falls on somebody. */
import { AnimationMixer, LoopOnce, MathUtils, type AnimationAction } from 'three';
import { CRANE } from '../../game/config';
import type { CraneState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { Body, Shape } from './body';
import { withoutRestTracks } from './clips';
import type { Rims } from './weld';

const RIMS: Rims = { default: 0.85, M_Glow: 0 };
const CLIPS = ['glide', 'flap', 'stoop', 'strike'] as const;
type ClipName = (typeof CLIPS)[number];
/** How quickly one way of flying gives way to another, per second. */
const TURNS_INTO: Record<ClipName, number> = { glide: 4.5, flap: 6, stoop: 22, strike: 30 };
/** Radians it leans over in its tightest turn, and points down in a stoop. */
const LEANS = 0.62;
const DIVES = 0.75;
/** It beats its wings to climb, to catch up, and now and then for no reason: for this long out of every so many seconds. */
const BEATS = { climb: 0.55, pace: 1.6, every: 7, lasts: 1.9 };
/** Light in its quills, and round its outline. */
const GLOW = { calm: 1.5, stoop: 5 };
const AURA = { calm: 0.2, stoop: 0.6 };
const SIZE = 1.05;

const { damp, lerp } = MathUtils;

export function createCrane(ctx: RenderContext): SceneSystem {
  const { assets, scene } = ctx;
  const shape = new Shape(assets, 'crane', RIMS);
  const body = new Body(ctx, shape);
  const { model } = body;
  const mixer = new AnimationMixer(model);
  const actions = {} as Record<ClipName, AnimationAction>;
  const clips = withoutRestTracks(assets.clips('crane'), model);
  for (const name of CLIPS) {
    const clip = clips.find((each) => each.name === name);
    if (!clip) throw new Error(`crane.glb has no clip "${name}"`);
    const action = (actions[name] = mixer.clipAction(clip));
    if (name === 'stoop' || name === 'strike') action.setLoop(LoopOnce, 1).clampWhenFinished = true;
    action.play();
    action.weight = name === 'glide' ? 1 : 0;
  }
  model.rotation.order = 'YXZ';
  // Drawn once at a size nobody can see, so that it does not arrive with a hitch.
  model.scale.setScalar(1e-4);
  body.setGlow(SOUL_COLOR, GLOW.calm);
  scene.add(model);
  let now: ClipName = 'glide';
  let pitch = 0;
  let fire = 0;
  let here = false;

  const wanted = (crane: Readonly<CraneState>, climb: number, time: number): ClipName => {
    if (crane.phase === 'stoops') return 'stoop';
    if (crane.phase === 'strikes') return 'strike';
    const idles = time % BEATS.every < BEATS.lasts;
    return idles || climb > BEATS.climb || crane.speed > CRANE.speed + BEATS.pace ? 'flap' : 'glide';
  };

  return {
    name: 'crane',
    update({ simDt, alpha }, { crane, time }) {
      if (crane.phase === 'away') {
        if (here) model.visible = here = false;
        return;
      }
      if (!here) {
        here = model.visible = true;
        model.scale.setScalar(SIZE);
        pitch = 0;
        // It arrives as light, and becomes a bird on the way.
        fire = 2.4;
      }
      const { heading, pheading, bank, pbank, speed } = crane;
      const climb = (crane.y - crane.py) * 60;
      const next = wanted(crane, climb, time);
      if (next !== now) {
        now = next;
        if (next === 'stoop' || next === 'strike') {
          actions[next].reset().play();
          // It is on him when it gets there, however long the way is.
          if (next === 'stoop') actions.stoop.timeScale = actions.stoop.getClip().duration / crane.arrives;
        }
      }
      for (const name of CLIPS) actions[name].weight = damp(actions[name].weight, name === now ? 1 : 0, TURNS_INTO[now], simDt);
      actions.flap.timeScale = 1 + Math.max(0, speed - CRANE.speed) * 0.05;
      mixer.update(simDt);

      const stoops = crane.phase === 'stoops';
      const dive = stoops ? DIVES : -Math.atan2(climb, Math.max(3, speed)) * 0.6;
      pitch = damp(pitch, dive, stoops ? 14 : 4, simDt);
      fire = damp(fire, stoops && crane.guards ? 1 : stoops ? 0.6 : 0, stoops ? 16 : fire > 1 ? 0.5 : 3, simDt);
      model.position.set(lerp(crane.px, crane.x, alpha), lerp(crane.py, crane.y, alpha), lerp(crane.pz, crane.z, alpha));
      model.rotation.set(pitch, lerp(pheading, heading, alpha), -LEANS * lerp(pbank, bank, alpha));
      body.setGlow(SOUL_COLOR, lerp(GLOW.calm, GLOW.stoop, fire));
      body.setAura(SOUL_COLOR, lerp(AURA.calm, AURA.stoop, fire));
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      body.dispose();
      shape.dispose();
    },
  };
}
