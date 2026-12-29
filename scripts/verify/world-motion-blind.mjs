/** The part of the view that moves fighters, without anything that needs a graphics card. It is a page for the Stage. */
import { MeshBasicMaterial, PlaneGeometry, Quaternion, Scene, Vector3 } from 'three';

export const drawn = {
  WorldView: 'src/render/worldView', WorldCast: 'src/render/worldActor', LocalMotion: 'src/world/prediction', SwingLead: 'src/world/hand',
};

export class Blind {
  constructor(G, assets, footwork) {
    const scene = new Scene();
    const cast = new G.WorldCast(assets, scene, { flashes: 'full' });
    cast.footwork = footwork;
    const motion = new G.LocalMotion();
    this.view = Object.assign(Object.create(G.WorldView.prototype), {
      cast, scene, motion, predicted: motion.position, hand: new G.SwingLead(), stamp: 0, settings: {}, actors: new Map(), foes: [],
      effects: { receive() {}, hoof() {}, dash() {} }, threats: { covers: () => false },
      context: { quality: { level: 'high' } }, governor: { given: 0, scale: 1 },
      disk: new PlaneGeometry(1, 1), blob: new MeshBasicMaterial(),
    });
  }
  receive(link, now) {
    this.view.stamp = now;
    this.view.motion.receive(link.frame, link.actors.get('me'), now);
  }
  press(seq, data, now, link) {
    this.view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values());
  }
  draw(link, dt, stick, now) {
    const { view } = this;
    const self = link.actors.get('me');
    const local = view.motion.advance(dt, now, stick, link.frame, self);
    for (const a of link.actors.values()) {
      const seen = view.actors.get(a.id) ?? view.make(a, a === self);
      seen.target = a;
      view.play(seen, a === self ? local : a, dt, a === self, link, now / 1000, stick);
    }
    view.scene.updateMatrixWorld(true);
  }
}

export const between = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Which way something looks, in the world. */
export function heading(o) {
  const { x, z } = new Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new Quaternion()));
  return Math.atan2(x, z);
}

/** How a player who runs to the right turns round at that second: with a tap on the stick, or with a blow right after it. */
const AT = 0.7;
export const turns = (slash) => ({
  ...Object.fromEntries([0.05, 0.08, 0.12].map((lasts) => [`a tap of ${lasts * 1000} ms`, (t) => (t < AT ? { x: 1 } : t < AT + lasts ? { x: -1 } : {})])),
  ...Object.fromEntries([0.05, 0.1].map((after) => [`a blow after ${after * 1000} ms`, (t) => (t < AT ? { x: 1 } : { x: -1, keys: t > AT + after && t < AT + after + 0.1 ? slash : 0 })])),
  'a tap and a blow': (t) => (t < AT ? { x: 1 } : t < AT + 0.08 ? { x: -1 } : { keys: t > AT + 0.12 && t < AT + 0.2 ? slash : 0 }),
});
/** By then the region has answered and he is still. */
export const TURNED = AT + 0.8;

/** Notes how far a body has turned from where it looked, and how much of that it has ever taken back, in radians. */
export class Turning {
  last;
  way = 0;
  back = 0;
  most = 0;
  look(model, second) {
    const now = heading(model);
    if (second < AT) return void (this.last = now);
    this.way += between(this.last, now);
    this.last = now;
    this.most = Math.max(this.most, Math.abs(this.way));
    this.back = Math.max(this.back, this.most - Math.abs(this.way));
  }
}
