import {it,expect} from 'vitest';
import {PlaneGeometry} from 'three';
import {clustered} from '../src/render/world/distanceLod';
it('preserves near detail and leaves original indices untouched',()=>{
 const g=new PlaneGeometry(10,10,60,60);
 const far=clustered(g,15)!;
 expect(far.index!.count).toBeLessThan(g.index!.count);
 expect(g.index!.count).toBe(21600);
 expect(clustered(g,15,20)).toBeUndefined();
});
