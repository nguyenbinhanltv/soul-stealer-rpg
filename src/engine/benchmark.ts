import type {PracticeStats} from './practice';

type Sample = ReturnType<PracticeStats['summary']>;
const key='hon-kiem.bench.v1';
export function recordBench(device:string, sample:Sample, version:string){
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? '[]');
    const previous=rows.find((r:{device:string})=>r.device===device);
    localStorage.setItem(key,JSON.stringify([{device,version,at:Date.now(),fps:sample.fps,low:sample.low,p99:sample.p99ms},...rows].slice(0,12)));
    return previous ? 'Previous · '+previous.fps+' FPS · p99 '+(previous.p99 ?? '—')+' ms · '+String(previous.version).slice(-12) : 'First sample on this configuration';
  }catch{return 'Local comparison unavailable';}
}
export function route(tick:number){
  return {moveX:Math.sin(tick/55),moveZ:Math.cos(tick/55),dash:tick%127===12,volley:tick%191===27,slash:tick%23===0};
}
