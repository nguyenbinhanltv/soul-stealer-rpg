/** Wall-clock samples stay independent from clamped simulation time. */
export class FrameProfiler {
  private readonly frames = new Float32Array(180);
  private readonly costs = new Map<string,number>();
  private count = 0;
  private gc: number | null = null;
  private observer?: PerformanceObserver;
  dropped = 0;

  enable(on:boolean) {
    if (!on) { this.observer?.disconnect(); this.observer = undefined; return; }
    if (typeof PerformanceObserver === 'undefined' || this.observer ||
        !PerformanceObserver.supportedEntryTypes.includes('gc')) return;
    this.gc = 0;
    this.observer = new PerformanceObserver(list=>{
      for(const sample of list.getEntries()) this.gc = Math.max(this.gc ?? 0,sample.duration);
    });
    this.observer.observe({entryTypes:['gc']});
  }
  reset() { this.count = this.dropped = 0; this.costs.clear(); if(this.gc!==null)this.gc=0; }
  frame(ms:number) { this.frames[this.count++ % this.frames.length] = ms; }
  add(name:string,ms:number) { this.costs.set(name,(this.costs.get(name) ?? 0)+ms); }
  report() {
    const n = Math.min(this.frames.length,this.count);
    const ms = Array.from({length:n},(_,i)=>this.frames[(this.count-n+i)%this.frames.length]);
    const sorted = [...ms].sort((a,b)=>a-b);
    const systems = [...this.costs].map(([name,v])=>({name,ms:v/Math.max(1,this.count)})).sort((a,b)=>b.ms-a.ms);
    return {ms,systems,gcMax:this.gc,p99:sorted[Math.ceil(n*.99)-1] ?? 0,dropped:Math.floor(this.dropped*60)};
  }
}
