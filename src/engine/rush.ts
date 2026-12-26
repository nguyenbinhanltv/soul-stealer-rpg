import { hundredths } from './duels';

export const GATES = ['warden','rival','dragon','giant','fox','rival','fox','giant','dragon','warden'] as const;
export const RUSH_KEY = 'hon-kiem.rush.v1';
export type Mutator = 'classic' | 'attrition' | 'glass';
export const rushKey = (mode:Mutator) => RUSH_KEY + (mode==='classic'?'':'.'+mode);
export const records = [RUSH_KEY,rushKey('attrition'),rushKey('glass')];
type Best = { time: number; flawless: boolean };
export type Rush = {
  mode: Mutator;
  gate: number;
  splits: {time:number; clean:boolean}[];
  hp: number;
  total: number;
  best: Best | null;
};
export function validRush(b: Best) {
  return b && Number.isFinite(b.time) && b.time>0 && typeof b.flawless==='boolean';
}
export function newRush(mode:Mutator='classic'): Rush {
  let best: Best | null = null;
  try {
    const b = JSON.parse(localStorage.getItem(rushKey(mode)) ?? 'null');
    if (validRush(b)) best = b;
  } catch { /* no previous result */ }
  return {mode,gate:0, splits:[], hp:1, total:0, best};
}

// Only call after a won duel. Health is a fraction so the cap follows the duelist.
export function clearGate(r:Rush, time:number, clean:boolean, health:number): Rush {
  if (r.gate !== r.splits.length || r.gate >= GATES.length) return r;
  const splits = [...r.splits,{time,clean}];
  const total = r.total + time;
  const hp = Math.min(1,health+(r.mode==='attrition'?0:0.2));
  let best = r.best;
  if (splits.length===GATES.length) {
    best = { time: Math.min(best?.time ?? Infinity,hundredths(total)), flawless: !!best?.flawless || splits.every(s=>s.clean) };
    try { localStorage.setItem(rushKey(r.mode),JSON.stringify(best)); } catch { /* session only */ }
  }
  return {...r, hp, splits, total, best};
}
