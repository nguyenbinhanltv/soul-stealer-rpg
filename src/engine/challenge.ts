import { BIOME_ORDER, FORMATION_ORDER, BONDS } from '../game/config';
import type { BondId } from '../game/types';
import type { Practice } from './practice';
const blades=['standard','slash','pierce','crush'] as const;
const patterns=[undefined,'cleave','leap','barrage'] as const;
const bonds=[undefined,...Object.keys(BONDS).sort() as BondId[]];
const waves=[1,3,5,10,15,20];
function tag(s:string){
  let sum=0;
  for(let i=0;i<s.length;i++)sum=(sum+(i+1)*s.charCodeAt(i))%1291;
  return sum.toString(36);
}
export function encode(p:Practice, rules:string) {
  const fields=[p.seed??321,p.wave,BIOME_ORDER.indexOf(p.biome),blades.indexOf(p.blade),
    patterns.indexOf(p.pattern),bonds.indexOf(p.bond),FORMATION_ORDER.indexOf(p.formation??'peacock'),
    +p.safe+2*Number(!!p.holdDash)+4*Number(!!p.arts)];
  const body='hk1-'+rules+'-'+fields.map(n=>n.toString(36)).join('-');
  return body+'-'+tag(body);
}
export function decode(text:string,rules:string):Practice|null{
  if(text.length>96)return null;
  const code=text.trim().toLowerCase();
  const parts=code.split('-');
  if(parts.length!==11)return null;
  const [seed,wave,b,k,d,a,f,flags]=parts.slice(2,-1).map(s=>parseInt(s,36));
  if(!(seed>0 && seed<=65535) || !waves.includes(wave) || !BIOME_ORDER[b] || !blades[k] ||
    !(d<patterns.length) || (d && wave!==5) || !(a<bonds.length) || !FORMATION_ORDER[f] || !(flags<8))return null;
  const setup={seed,wave,biome:BIOME_ORDER[b],blade:blades[k],pattern:patterns[d],bond:bonds[a],
    formation:FORMATION_ORDER[f],safe:!!(flags&1),holdDash:!!(flags&2),arts:!!(flags&4)};
  return encode(setup,rules)===code?setup:null;
}
