import type { Scene } from '../audio/music';
import { lordStage } from './hunts';
import { isLord } from './lords';
import type { Frame, Pose } from './protocol';
import { distance, places } from './shore';

type Listener = Pick<Pose, 'x' | 'z' | 'hp' | 'max'>;

/** One local listener, using seconds on the client's monotonic clock. A world
 * packet never schedules audio by itself. Silence leaves warning effects free. */
export class FieldScore {
  private encounter = '';
  private restUntil = 0;
  private quietSince?: number;

  reset() {
    this.encounter = '';
    this.restUntil = 0;
    this.quietSince = undefined;
  }

  read(f: Frame, self: Listener, now: number): Scene | undefined {
    if (!f.areaPreview) {
      this.reset();
      return;
    }
    const fallen = !!f.dead || self.hp <= 0;
    const outside = f.area === 'shore' && !f.run && !f.duel;
    const warden = outside && f.warden && 'joined' in f.warden && f.warden.joined ? f.warden : undefined;
    const gate = outside && f.gate.phase === 'fight' && distance(self, places.gate) <= 22;
    // Of a hunt only the lord at its end.
    const lord = f.run?.kind !== 'hunt' || (f.run.step === lordStage && f.run.phase === 'fight');
    const boss = f.run?.alive && lord ? f.run.kind + '/' + f.run.step : warden ? 'warden' : gate ? 'gate' : '';
    const next = fallen ? 'fallen' : boss || (f.combat ? 'fight' : 'calm');

    if (this.encounter !== next) {
      const wasBoss = this.encounter && !['fight', 'fallen', 'calm'].includes(this.encounter);
      if (fallen) this.restUntil = now + 18;
      else if (boss) this.restUntil = now + 1;
      else if (wasBoss) this.restUntil = now + 18;
      else if (next === 'fight') this.restUntil = now;
      else if (this.encounter === 'fight') this.restUntil = Math.max(this.restUntil, now + 6);
      this.encounter = next;
      this.quietSince = undefined;
    }
    if (fallen || now < this.restUntil) return;
    if (next === 'calm') {
      this.quietSince ??= now;
      if (now - this.quietSince >= 75) {
        this.restUntil = now + 18;
        this.quietSince = undefined;
        return;
      }
    }
    return {
      biome: f.area === 'lake' && f.winter ? 'winter' : 'spring',
      mood: boss ? 'boss' : f.combat ? 'fight' : 'calm',
      lord: gate ? 'giant' : f.run && isLord(f.run.kind) ? f.run.kind : f.run?.kind === 'palace' ? 'dragon' : 'warden',
      late: warden?.phase === 2 || (gate && f.gate.layer >= 2) || (f.run?.kind !== 'hunt' && !!f.run?.lord?.roused),
      heat: f.combat ? 1 : 0,
      faint: self.hp < self.max * 0.3,
      ending: null,
    };
  }
}
