import {Box3,Vector3,type BufferGeometry} from 'three';

// Keep attributes on their original vertices. Only remap indices whose
// positions occupy a tiny cell. Compact once per asset on explicit opt-in.
export function clustered(g:BufferGeometry, divisions:number, radius=0) {
  const attr=g.getAttribute('position');
  const bounds=new Box3().setFromBufferAttribute(attr as import('three').BufferAttribute);
  const step=Math.max(...bounds.getSize(new Vector3()).toArray())/divisions;
  const table=new Map<number,number>(), remap=new Uint32Array(attr.count);
  if(!step || !g.index)return;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i), y=attr.getY(i), z=attr.getZ(i);
    if(x*x+z*z<radius*radius){remap[i]=i;continue;}
    const key=Math.round(x/step)+4096*(Math.round(y/step)+4096*Math.round(z/step));
    const before=table.get(key);
    if(before===undefined)table.set(key,i);
    remap[i]=before??i;
  }
  const reduced:number[]=[];
  for(let i=0,n=Math.min(g.drawRange.count,g.index.count);i<n;i+=3){
    const a=remap[g.index.getX(i)],b=remap[g.index.getX(i+1)],c=remap[g.index.getX(i+2)];
    if(a!==b && a!==c && b!==c) reduced.push(a,b,c);
  }
  if(!reduced.length || reduced.length>=Math.min(g.drawRange.count,g.index.count))return;
  const low=g.clone();
  low.setIndex(reduced);
  low.setDrawRange(0,reduced.length);
  return low;
}
