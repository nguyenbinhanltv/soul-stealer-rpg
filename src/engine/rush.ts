import { hundredths } from './duels';

export const GATES = ['warden','rival','dragon','giant','fox','rival','fox','giant','dragon','warden'] as const;
export const RUSH_KEY = 'hon-kiem.rush.v1';
export const seasons=['spring','summer','autumn','winter'] as const;
export const routes=[
  ['warden','warden'],
  ['brute','dragon'],
  ['spider','fox'],
  ['giant','rival'],
] as const;
export const gifts=['gale','mirror','thunder'] as const;
export type Mutator = 'expedition' | 'classic' | 'attrition' | 'glass';
export const rushKey = (mode:Mutator) => RUSH_KEY + (mode==='classic'?'':'.'+mode);
export const records = [rushKey('expedition'),RUSH_KEY,rushKey('attrition'),rushKey('glass')];
type Best = { time: number; flawless: boolean };
export type Rush = {
  route?: (0|1)[];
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
  return {mode,route:mode==='expedition'?[]:undefined,gate:0, splits:[], hp:1, total:0, best};
}

// Only call after a won duel. Health is a fraction so the cap follows the duelist.
export function clearGate(r:Rush, time:number, clean:boolean, health:number): Rush {
  const limit=r.route?seasons.length:GATES.length;
  if (r.gate !== r.splits.length || r.gate >= limit) return r;
  const splits = [...r.splits,{time,clean}];
  const total = r.total + time;
  const hp = Math.min(1,health+(r.mode==='classic'||r.mode==='glass'?0.2:0));
  let best = r.best;
  if (splits.length===limit) {
    best = { time: Math.min(best?.time ?? Infinity,hundredths(total)), flawless: !!best?.flawless || splits.every(s=>s.clean) };
    try { localStorage.setItem(rushKey(r.mode),JSON.stringify(best)); } catch { /* session only */ }
  }
  return {...r, hp, splits, total, best};
}
