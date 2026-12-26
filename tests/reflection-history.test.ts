import {Matrix4} from 'three';
import {expect,it} from 'vitest';
import {steadyMirror} from '../src/render/world/reflectionHistory';
it('rejects disocclusion risks from camera movement',()=>{
 const base=new Matrix4();
 expect(steadyMirror(base,new Matrix4().makeTranslation(.01,0,0))).toBe(true);
 expect(steadyMirror(base,new Matrix4().makeRotationY(.1))).toBe(false);
});
