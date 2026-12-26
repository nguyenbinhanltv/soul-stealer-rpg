import {it,expect} from 'vitest';
import {Governor,pressure} from '../src/render/quality';
it('keeps sharpness when CPU bound and responds to selected frame budget',()=>{
 const run=(target:number,cpu=false)=>{
  const g=new Governor(0);
  for(let i=0;i<160;i++)g.update(1/36,false,target,cpu);
  return g.scale;
 };
 expect(run(60,true)).toBe(1);
 expect(run(30)).toBe(1);
 expect(run(60)).toBeLessThan(1);
 expect(pressure(5,null,60)).toBe('GPU unknown');
 expect(pressure(4,20,60)).toBe('GPU');
});
