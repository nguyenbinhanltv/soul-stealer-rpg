import { onRoad } from './animals';
import { bouts, palm, settles } from './bouts';
import { PARRY, PLAYER } from '../game/config';
import { array, lunge, moves, rush, stride } from './callings';
import { blowOf, HZ, key, type Frame, type Input, type Pose } from './protocol';
import { distance, move, offset, origin, toward, type Point } from './shore';
import { threatened } from './telegraph';
import { onFoot, WalkReplay } from './walkReplay';

type Action = { seq: number; until: number; anim: string; face: number; expires: number };
const leads = (anim?: string) => anim === 'dash' || anim === 'rush';

/**
 * Lead the local pose between network frames. It owns no combat state. Even a perfect-looking
 * guard still needs an authoritative parry event before it heals or gives feedback.
 */
export class LocalMotion {
  readonly position: Point = { ...origin };
  private readonly walk = new WalkReplay();
  private action?: Action;
  private received = -Infinity;
  private previousSlash = 0;
  private comboEnd = 0;
  /** How long a dash or a rush carries the fighter, and how fast. */
  private dashEnd = 0;
  private pace: number = PLAYER.dashSpeed;
  /** Number of the last command that took him off the animal. */
  private dismount = 0;

  /** Whether to draw him on the animal. Any command but a step takes him off, and his own page need not wait for the
   * region to say so. His way still counts as ridden until then, because the region carries him on as far. */
  riding(f: Frame) {
    return !!f.riding && this.dismount <= f.ack;
  }

  /** Manual steering has its own correction in receive(), including the release in flight. */
  get steering() {
    return this.walk.pending;
  }

  stopWalking() {
    this.walk.reset();
  }

  reset() {
    this.stopWalking();
    this.action = undefined;
    this.dismount = 0;
    this.received = -Infinity;
    this.dashEnd = this.comboEnd = this.previousSlash = 0;
  }

  /** The server's tick by now, as well as the page can tell. */
  private tick = (f: Frame, now: number) => f.tick + (f.transit ?? 0) + ((now - this.received) * HZ) / 1000;
  /**
   * How many ticks of a rush are left, in a match. There it sets off some time after the button. The page has been told when it
   * lands and where, so it does not wait to hear that it began.
   */
  private rushing(f: Frame, self: Pose, now: number) {
    if (!f.duel || self.calling !== 'fist' || !self.warn || (self.anim !== 'cast' && self.anim !== 'rush') || this.action)
      return 0;
    const left = self.warn - this.tick(f, now);
    return left <= settles.fist ? Math.max(0, left) : 0;
  }

  receive(f: Frame, self: Pose, now: number) {
    const fresh = now - this.received > 500;
    const pending = this.action;
    if (fresh || f.dead || !self.hp) {
      this.reset();
      this.position.x = self.x;
      this.position.z = self.z;
    } else {
      this.received = now;
      if (pending && (pending.seq <= f.ack || pending.expires <= now)) {
        if (leads(pending.anim) && self.anim !== pending.anim) this.dashEnd = 0;
        this.action = undefined;
      }
      const ahead = this.rushing(f, self, now) > 0 || (!!f.duel && self.anim === 'rush' && self.warn > 0),
        leading = ahead || (now < this.dashEnd && (leads(this.action?.anim) || leads(self.anim)));
      const target = this.walk.target(f, self);
      const gap = distance(target, this.position);
      const weight = ahead
        ? 0
        : gap > (leading ? PLAYER.dashSpeed * PLAYER.dashDuration + 0.5 : 1.25)
          ? 1
          : leading
            ? 0
            : 0.45;
      this.position.x += (target.x - this.position.x) * weight;
      this.position.z += (target.z - this.position.z) * weight;
    }
    this.received = now;
    if (self.anim.startsWith('slash_')) {
      this.previousSlash = blowOf(self.anim);
      this.comboEnd = self.until + Math.round(HZ * 0.5);
    }
  }

  press(seq: number, data: Input, now: number, f: Frame, self: Pose, actors: Iterable<Pose>) {
    const { keys, x, z } = data;
    if (onFoot(f) && self.hp && now - this.received <= 150) this.walk.sent(seq, data);
    else this.walk.reset();
    if (seq && keys && f.riding) this.dismount = seq;
    if (!seq || !self.hp || f.dead || now - this.received > 150 || !(keys & (key.slash | key.cast | key.dash))) return;
    const tick = Math.round(this.tick(f, now));
    const begin = (anim: string, seconds: number, face = self.face) => {
      this.action = {
        seq,
        anim,
        face,
        until: tick + Math.round(seconds * HZ),
        expires: now + Math.min(220, seconds * 1000),
      };
    };
    if (keys & key.dash && !f.dash && self.anim !== 'dash' && now >= this.dashEnd) {
      begin('dash', PLAYER.dashDuration, Math.hypot(x, z) > 0.1 ? Math.atan2(x, z) : self.face);
      this.dashEnd = now + PLAYER.dashDuration * 1000;
      this.pace = PLAYER.dashSpeed;
      return;
    }
    if (now < this.dashEnd || self.anim === 'dash' || this.action) return;
    const own = moves[self.calling ?? 'sword'];
    let near: Pose | undefined,
      r = Infinity,
      alarm: Pose | undefined;
    for (const a of actors) {
      if (!a.hp || a.kind === 'ronin' || (a.kind === 'dummy' && !f.held)) continue;
      if (a.kind === 'warden' && f.warden && 'joined' in f.warden && !f.warden.joined) continue;
      const d = distance(self, a);
      if (d < r && d <= own.cast + (a.kind === 'gate' ? 1.6 : 0)) {
        near = a;
        r = d;
      }
      if (
        keys & key.slash &&
        a.kind !== 'gate' &&
        a.warn >= tick &&
        a.warn - tick <= PARRY.notice * HZ &&
        (!alarm || alarm.warn > a.warn) &&
        threatened(a, self, f.aimed?.includes(a.id) ?? false)
      )
        alarm = a;
    }
    if (alarm) begin('guard', PARRY.holds, toward(self, alarm));
    else if (self.until <= tick) {
      if (keys & key.cast && !f.cast && self.calling === 'seal' && !f.duel)
        begin('inscribe', array.lasts, near ? toward(self, near) : self.face);
      else if (keys & key.cast && !f.cast && near) {
        if (self.calling === 'fist') {
          const { face, speed } = lunge(this.position, near, near.kind === 'gate' ? 1.6 : 0);
          begin('rush', rush.lasts, face);
          this.dashEnd = now + rush.travel * 1000;
          this.pace = speed;
        } else begin('cast', 18 / HZ);
      } else if (keys & key.slash) {
        const combo = tick < this.comboEnd ? (this.previousSlash % 3) + 1 : 1;
        const lock = near && r <= own.start + (near.kind === 'gate' ? 1.6 : 0);
        begin('slash_' + combo, own.pace[combo - 1], lock && near ? toward(self, near) : self.face);
      }
    }
  }

  advance(dt: number, now: number, axes: Point, f: Frame, self: Pose) {
    if (this.action && this.action.expires <= now) this.action = undefined;
    const pose = this.action ? { ...self, anim: this.action.anim, face: this.action.face, until: this.action.until } : self;
    if (now - this.received > 150 || !self.hp || f.dead) {
      this.walk.reset();
      return self;
    }
    if (onFoot(f) && (pose.anim === 'idle' || pose.anim === 'run')) this.walk.advance(dt);
    else this.walk.reset();
    const left = this.rushing(f, self, now);
    if (left) {
      const end = offset(self, self.face, self.radius - palm),
        part = Math.min(1, (dt * HZ) / left);
      this.position.x += (end.x - this.position.x) * part;
      this.position.z += (end.z - this.position.z) * part;
      return { ...pose, anim: 'rush' };
    }
    if (now < this.dashEnd && leads(pose.anim)) {
      move(this.position, Math.sin(pose.face), Math.cos(pose.face), this.pace * dt, f.area, f.winter, f.iceOpen);
    } else if (pose.anim !== 'dash') {
      // Whoever is about to strike in a match walks as slowly here as on the server.
      const slow = f.duel && self.warn > this.tick(f, now) ? bouts[self.calling ?? 'sword'].stride : stride(pose.anim);
      move(
        this.position,
        axes.x,
        axes.z,
        PLAYER.speed * dt * slow * (f.riding && onRoad(this.position, f.area, f.winter) ? 1.25 : 1),
        f.area,
        f.winter,
        f.iceOpen,
      );
    }
    return pose;
  }
}
