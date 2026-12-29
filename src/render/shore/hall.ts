import * as T from 'three';
import type { Frame } from '../../world/protocol';
import { boatMark, court } from '../../world/runs';
import { distance, offset, pt, toward, type Point } from '../../world/shore';
import { tau } from './ground';
import type { Land } from './land';
import type { Surfaces } from './surfaces';

/** A lantern on the ground, stone first and then what burns. */
export function altar(surfaces: Surfaces) {
  const shrine = new T.Group(),
    flame = surfaces.prop('props', 'lantern_light');
  flame.add(surfaces.shine(1.45, 0, 1.15));
  shrine.add(surfaces.prop('props', 'lantern_stone'), flame);
  shrine.scale.setScalar(0.68);
  return shrine;
}

/** The floor on which runs and the wars of guilds are held. Nothing else of the shore is there with it. */
export class Hall {
  private readonly root = new T.Group();
  private readonly altar: T.Group[] = [];
  private readonly launch = new T.Group();
  constructor(land: Land) {
    const { surfaces, copies } = land,
      { root } = this,
      lantern = () => [surfaces.prop('props', 'lantern_stone'), surfaces.prop('props', 'lantern_light')] as const;
    const floor = surfaces.prop('diorama', 'ground');
    floor.scale.setScalar(1.48);
    floor.position.y = -0.022;
    root.add(floor);
    root.position.set(court.x, 0, court.z);
    land.root.add(root);
    for (let k = 0; k < 12; k++) {
      const r = offset(pt(0, 0), (tau * k) / 12, 12.65);
      const lamp = new T.Group();
      lamp.add(...lantern());
      lamp.position.set(r.x, 0, r.z);
      lamp.rotation.y = (tau * k) / 12;
      root.add(copies.take(lamp));
    }
    for (let k = 0; k < 3; k++) {
      const shrine = altar(surfaces);
      root.add(shrine);
      this.altar.push(shrine);
    }
    this.launch.add(surfaces.prop('ferry', 'ferry_body'), surfaces.prop('ferry', 'ferry_lamp'));
    this.launch.position.set(1, 0, -11);
    this.launch.rotation.y = Math.PI / 2;
    root.add(this.launch);
  }
  get visible() {
    return this.root.visible;
  }
  update(frame: Frame | undefined, dt: number) {
    // A hunt goes over the open ground.
    const run = frame?.run?.kind === 'hunt' ? undefined : frame?.run;
    this.root.visible = !!run || !!frame?.duel?.war;
    if (!this.root.visible) return;
    this.launch.visible = run?.kind === 'palace';
    const led = run?.marks.find((m) => m.label === boatMark);
    this.sail(led, dt);
    this.altar.forEach((node, i) => {
      const mark = run?.marks[i] ?? frame?.duel?.lights[i];
      node.visible = !!mark && mark !== led;
      if (!mark) return;
      node.position.set(mark.x - court.x, 0, mark.z - court.z);
      node.children[1].visible = 'done' in mark ? mark.done : mark.owner !== null;
    });
  }
  /** The boat of the palace lies at the edge, or small on the floor where somebody leads it to the anchor. */
  private sail(led: Point | undefined, dt: number) {
    const { position: at, rotation, scale } = this.launch,
      to = led ? pt(led.x - court.x, led.z - court.z) : pt(1, -11),
      way = distance(at, to);
    scale.setScalar(led ? 0.36 : 1);
    if (!led || way > 3) {
      at.set(to.x, 0, to.z);
      rotation.y = led ? toward(to, pt(0, 0)) : Math.PI / 2;
      return;
    }
    const turn = toward(at, to) - rotation.y;
    if (way > 0.03) rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 6));
    at.x += (to.x - at.x) * (1 - Math.exp(-dt * 12));
    at.z += (to.z - at.z) * (1 - Math.exp(-dt * 12));
  }
}
