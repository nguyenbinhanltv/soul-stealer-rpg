import { BONDS, FORMATIONS, PARRY, TICK } from '../game/config';
import { t } from '../i18n';
import type { BondId, FormationId, PlayerState, BiomeId, BladeArchetype, Sim } from '../game/types';

export interface Practice {
  seed?:number;
  wave: number;
  biome: BiomeId;
  blade: BladeArchetype | 'standard';
  safe: boolean;
  arts?: boolean;
  school?: boolean;
  benchmark?: boolean;
  diagnostics?: boolean;
  holdDash?: boolean;
  pattern?: 'cleave' | 'leap' | 'barrage';
  bond?: BondId;
  formation?: FormationId;
}

export function rehearse(sim: Sim, { seed=321, wave, biome, blade, safe, holdDash, pattern, bond, formation, arts }: Practice): void {
  // A fixed non-daily seed makes repeated trials comparable. Even a standard
  // loadout always goes through debug, invalidating the local tape.
  sim.startRun({ seed, biome, pondOnly: true });
  sim.debug.gotoWave(pattern ? 5 : wave);
  if (arts) sim.debug.arts();
  sim.debug.drill(pattern, formation);
  if (bond) for (const blessing of BONDS[bond].pair) sim.debug.bless(blessing);
  sim.debug.holdDashDirection(!!holdDash);
  sim.debug.setInvulnerable(safe);
  if (blade !== 'standard') sim.debug.grantBlade(blade, 5);
}

const PLAN = 'hon-kiem.build.v1';
export function savePlan({ formation, blade, bond }: Practice) {
  try { localStorage.setItem(PLAN, JSON.stringify({ formation, blade, bond })); return true; }
  catch { return false; }
}
export function readPlan(): Partial<Practice> {
  try {
    const { formation, blade, bond } = JSON.parse(localStorage.getItem(PLAN) ?? '{}');
    if (!['standard','slash','pierce','crush'].includes(blade)) return {};
    return { blade, formation: Object.hasOwn(FORMATIONS, formation) ? formation : undefined, bond: Object.hasOwn(BONDS, bond) ? bond : undefined };
  } catch { return {}; }
}

/** Real RAF intervals, independent of simulation slowdown and the 100 ms step cap. */
export class PracticeStats {
  private readonly intervals = new Float32Array(3600);
  private samples = 0;
  private last = 0;
  readonly timeline:{tick:number;event:string}[]=[];
  private action = '';
  private pending = -1;
  observe(tick:number, p:PlayerState, dash:boolean, slash:boolean) {
    const log=(event:string)=>{
      if(this.timeline.length>=80)this.timeline.shift();
      this.timeline.push({tick,event});
    };
    if(dash){ this.pending=tick; log('Dash requested'); }
    if(slash && !this.held) log('Slash requested');
    if(this.action!==p.action){
      if(p.action==='dash'||p.action==='issen'){
        if(this.pending>=0) log('Dash accepted after '+(tick-this.pending)+' ticks');
        this.pending=-1;
      }
      log((this.action||'Start')+' → '+p.action);
      this.action=p.action;
    }
    if(this.pending>=0 && tick-this.pending>=12){log('Dash expired');this.pending=-1;}
  }
  hits = 0;
  parries = 0;
  reactions = 0;
  reactionTicks = 0;
  warnings = 0;
  private windup = -1;
  beginWindup(tick: number) { this.windup = tick; this.warnings++; }
  respond(tick: number) {
    if (this.windup < 0) return;
    const elapsed = tick - this.windup;
    this.windup = -1;
    if (elapsed < 0 || elapsed > 90) return;
    this.reactions++;
    this.reactionTicks += elapsed;
  }
  attempts = 0;
  feedback = '';
  private lastDue = -Infinity;
  private lastPress = -Infinity;
  private held = false;
  private expiry = 0;

  // Use the same predicted threat as the sword cue. Actual parries count only on contact.
  coach(tick: number, player: PlayerState, slash: boolean) {
    if (tick >= this.expiry) this.feedback = '';
    if (player.threatId) this.lastDue = tick + player.threatIn / TICK;
    const edge = slash && !this.held;
    this.held = slash;
    if (!edge) return;
    this.respond(tick);
    const since = (tick - this.lastPress) * TICK;
    this.lastPress = tick;
    const lead = (this.lastDue - tick) * TICK;
    if (!player.threatId && (lead > 0 || lead < -0.25)) return;
    this.attempts++;
    this.expiry = tick + 90;
    const ms = Math.round(Math.abs(lead) * 1000);
    if (player.heldBy || ['dash','ride','issen','thrust','myriad','hurt','dead'].includes(player.action)) this.feedback = t('fight.locked');
    else if (since < PARRY.calm) this.feedback = t('fight.repeated', { ms: Math.ceil((PARRY.calm - since) * 1000) });
    else if (lead <= 0) this.feedback = t('fight.late', { ms });
    else if (lead >= PARRY.notice) this.feedback = t('fight.early', { ms: Math.round((lead - PARRY.notice) * 1000) });
    else this.feedback = t('fight.inWindow', { ms });
  }
  private lostMs = 0;

  discard(seconds: number): void {
    this.lostMs += Math.max(0, seconds) * 1000;
  }

  intervalsMs(): number[] {
    const count = Math.min(this.samples, this.intervals.length);
    const start = this.samples - count;
    return Array.from({ length: count }, (_, i) => this.intervals[(start + i) % this.intervals.length]);
  }

  frame(now: number): void {
    if (this.last && now > this.last) this.intervals[this.samples++ % this.intervals.length] = now - this.last;
    this.last = now;
  }

  interrupt(): void {
    this.last = 0;
  }

  summary() {
    // Only called on pause or defeat. Leave the ring in chronological order.
    const times = this.intervals.slice(0, this.samples).sort();
    const frames = times.length;
    const slow = Math.ceil(frames / 100);
    let total = 0, tail = 0;
    for (let i = 0; i < frames; i++) {
      total += times[i];
      if (i >= frames - slow) tail += times[i];
    }
    return {
      frames, hits: this.hits, warnings: this.warnings, reactions: this.reactions,
      reactionMs: this.reactions ? Math.round(1000 * TICK * this.reactionTicks / this.reactions) : null, feedback: this.feedback, attempts: this.attempts, parries: this.parries, droppedTicks: Math.floor(this.lostMs * 0.06 + 1e-6),
      fps: total ? Math.round(10000 * frames / total) / 10 : null,
      low: frames >= 100 ? Math.round(10000 * slow / tail) / 10 : null,
      p99ms: frames >= 100 ? Math.round(times[Math.ceil(frames * 0.99) - 1] * 10) / 10 : null,
    };
  }
}
