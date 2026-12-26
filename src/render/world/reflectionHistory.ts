import type {Matrix4} from 'three';
export function steadyMirror(view:Matrix4,last:Matrix4){
 for(let i=0;i<16;i++){
  if(Math.abs(view.elements[i]-last.elements[i])>(i>=12 ? .055 : .002))return false;
 }
 return true;
}
