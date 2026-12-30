import type { GameEvent } from '../game/types';
import { isStopped } from './stopped';

export const MANUAL = 'hon-kiem.manual.v1';
/** How often each of the four has to be shown: parries, perfect dodges, changes of formation, a lord felled without a scratch. */
export const paths = [12, 8, 15, 1] as const;
export function validPages(v:unknown): v is number[] {
  return Array.isArray(v) && v.length===4 && v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=paths[i]);
}
export function pages() {
  try {
    const v = JSON.parse(localStorage.getItem(MANUAL) ?? 'null');
    if (validPages(v)) return v;
  } catch { /* unavailable */ }
  return [0,0,0,0];
}

export class Lesson {
  counts = [0,0,0,0];
  clean = false;
  observe(event: GameEvent) {
    if (isStopped(event)) this.counts[0]++;
    switch(event.type) {
      case 'still': this.counts[1]++; break;
      case 'formation': this.counts[2]++; break;
      case 'bossSpawn': this.clean=true; break;
      case 'playerHit': this.clean=false; break;
      case 'bossDefeated': if(this.clean) this.counts[3]++; this.clean=false;
    }
  }
  apply(progress:number[]) {
    for(let i=0;i<4;i++) {
      if (i===3 && progress.slice(0,3).some((n,j)=>n<paths[j])) break;
      progress[i]=Math.min(paths[i],progress[i]+this.counts[i]);
    }
    return progress;
  }
  finish() {
    try { localStorage.setItem(MANUAL,JSON.stringify(this.apply(pages()))); } catch { /* no storage */ }
  }
}
