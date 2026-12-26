import { DataTexture, NearestFilter, RepeatWrapping, RGFormat } from 'three';

// A periodic 32 KiB table of the jittered sites used by the two cellular fields.
// Preserve the actual nearest-distance calculation, the bends and the crack widths.
export function iceSites() {
  const f = Math.fround;
  const hash = (x:number, z:number, a:number, b:number) => {
    const v = f(f(Math.sin(f(f(x*f(a))+f(z*f(b))))) * f(43758.5453));
    return Math.round((v - Math.floor(v))*255);
  };
  const data = new Uint8Array(128*128*2);
  let i = 0;
  for (let z=-64; z<64; z++) for (let x=-64; x<64; x++) {
    data[i++] = hash(x,z,127.1,311.7);
    data[i++] = hash(x,z,269.5,183.3);
  }
  const t = new DataTexture(data,128,128,RGFormat);
  t.name = 'pond.iceSites';
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}
