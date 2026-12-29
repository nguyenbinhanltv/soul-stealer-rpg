import type {Told} from '../ui/notices';
import type {PracticeStats} from './practice';

type Sample = ReturnType<PracticeStats['summary']>;
const key='hon-kiem.bench.v1';
export function recordBench(device:string, sample:Sample, version:string):Told{
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? '[]');
    const previous=rows.find((r:{device:string})=>r.device===device);
    localStorage.setItem(key,JSON.stringify([{device,version,at:Date.now(),fps:sample.fps,low:sample.low,p99:sample.p99ms},...rows].slice(0,12)));
    return t => previous ? t('practice.previous',{fps:previous.fps ?? '–',p99:previous.p99 ?? '—',version:String(previous.version).slice(-12)}) : t('practice.first');
  }catch{return t => t('practice.apartFrom');}
}
export function route(tick:number){
  return {moveX:Math.sin(tick/55),moveZ:Math.cos(tick/55),dash:tick%127===12,volley:tick%191===27,slash:tick%23===0};
}
