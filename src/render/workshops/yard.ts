/** Walkable detail. XZ stays in simulation coordinates. The old dais reaches up to
 * .006, the film of water on it is at .012 and the lowest warning at .03, see
 * `settle`. Each bevel gets its own normal and dark footing.
 * Everything is built once per site and submitted together, including the inlay. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Mesh, MeshStandardMaterial, SRGBColorSpace, Texture } from 'three';
import { ICE } from '../../game/config';
import type { RenderContext } from '../contracts';
import { stylize } from '../stylized';

export type Corner = [x: number, y: number, z: number];
type UV = [u:number, v:number];
export const tau = Math.PI * 2;
export const timber = 0, brass = 1, ceramic = 2, stone = 3, fibre = 4, enamel = 5, copper = 6;

/** Decoration never advances a gameplay stream. */
export function sampler(seed: number) {
  let bits = seed;
  return () => {
    bits = (Math.imul(1664525,bits) + 1013904223) | 0;
    return (bits >>> 0) / 4294967296;
  };
}

export class Yard {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly uv: number[] = [];
  private readonly surfaces: number[] = [];
  private readonly faces: number[] = [];
  private readonly tint = new Color();

  quad(kind: number, tint: number, points: [Corner,Corner,Corner,Corner], tone=1, coords?: [UV,UV,UV,UV]) {
    const start=this.surfaces.length;
    const c=this.tint.setHex(tint).multiplyScalar(tone);
    const [a,b,corner,d]=points;
    // Pin crowns and arcs with an inner radius of zero end in a point.
    const triangle=corner[0]===d[0]&&corner[1]===d[1]&&corner[2]===d[2];
    const w=Math.hypot(a[0]-b[0],a[2]-b[2]), h=Math.hypot(a[0]-d[0],a[2]-d[2]);
    for(let i=0;i<(triangle?3:4);i++){
      this.positions.push(...points[i]);
      this.colors.push(c.r,c.g,c.b);
      this.surfaces.push(kind);
      if(coords)this.uv.push(...coords[i]);
      else this.uv.push(i===0||i===3?0:w,i<2?0:h);
    }
    const y=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]);
    if(triangle)this.faces.push(start,start+(y>=0?1:2),start+(y>=0?2:1));
    else if(y>=0)this.faces.push(start,start+1,start+3,start+1,start+2,start+3);
    else this.faces.push(start,start+3,start+1,start+1,start+3,start+2);
  }

  /** Bottom skirt is shallow enough for grout, deep enough to meet the water. */
  bevel(kind:number,tint:number,inner:[Corner,Corner,Corner,Corner],outer:[Corner,Corner,Corner,Corner],tone=1){
    this.quad(kind,tint,inner,tone);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.quad(kind,tint,[inner[i],inner[j],outer[j],outer[i]],tone*(i===0||i===3?1.18:0.65));
    }
  }

  slat(kind:number,tint:number,x:number,z:number,length:number,width:number,angle:number,y:number,cut=0.032,tone=1){
    const dx=Math.cos(angle), dz=Math.sin(angle);
    const at=(u:number,v:number,height:number):Corner=>[x+dx*u-dz*v,height,z+dz*u+dx*v];
    const edge=(trim:number,h:number):[Corner,Corner,Corner,Corner]=>{
      const l=length/2-trim,b=width/2-trim;
      return [at(-l,-b,h),at(l,-b,h),at(l,b,h),at(-l,b,h)];
    };
    const lip=Math.min(cut,width*0.3,length*0.3);
    this.bevel(kind,tint,edge(lip,y),edge(0,y-Math.min(0.023,lip*0.7)),tone);
  }

  arc(kind:number,tint:number,x:number,z:number,r0:number,r1:number,a:number,b:number,y:number,n:number,tone=1){
    const at=(r:number,t:number):Corner=>[x+r*Math.cos(t),y,z+r*Math.sin(t)];
    let prev=a;
    for(let i=1;i<=n;i++){
      const t=a+((b-a)*i)/n;
      this.quad(kind,tint,[at(r1,prev),at(r1,t),at(r0,t),at(r0,prev)],tone);
      prev=t;
    }
  }

  /** A single truncated paving stone. Angles are measured from +X along +Z. */
  wedge(kind:number,tint:number,x:number,z:number,r0:number,r1:number,a:number,b:number,y:number,tone=1,cut=.032){
    if(r1<=r0||r0<=0||b<=a)throw new RangeError(`wedge(${r0},${r1},${a},${b})`);
    const pair=(r:number,angle:number,h:number):Corner=>[x+r*Math.cos(angle),h,z+r*Math.sin(angle)];
    const bevel=Math.min(cut,(r1-r0)*.24,(b-a)*r0*.2);
    const ring=(d:number,h:number):[Corner,Corner,Corner,Corner]=>[
      pair(r0+d,a+d/r0,h),pair(r1-d,a+d/r1,h),pair(r1-d,b-d/r1,h),pair(r0+d,b-d/r0,h)];
    this.bevel(kind,tint,ring(bevel,y),ring(0,y-Math.min(.02,bevel*.53)),tone);
  }

  /** Planar decal on a real disk. Polar UVs would pinch the flower in the middle. */
  medallion(kind:number,tint:number,x:number,z:number,r:number,y:number,
             bounds:[number,number,number,number],angle=0,n=64){
    const [u,v,w,h]=bounds;
    const coord=(a:number):UV=>[u+w*(.5+.5*Math.cos(a-angle)),v+h*(.5+.5*Math.sin(a-angle))];
    const p=(a:number):Corner=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
    for(let i=0;i<n;i+=2){
      const a=tau*i/n,b=tau*(i+1)/n,d=tau*(i+2)/n;
      this.quad(kind,tint,[p(a),p(b),p(d),[x,y,z]],1,[coord(a),coord(b),coord(d),[u+w*.5,v+h*.5]]);
    }
  }

  /** Small hemispherical caps over a dark socket. */
  pin(x:number,z:number,r:number,y:number,tint=0xc9a56b){
    const at=(a:number,d:number,h:number):Corner=>[x+Math.cos(a)*d*r,h,z+Math.sin(a)*d*r];
    for(let i=0;i<7;i++){
      const a=i*tau/7,b=(i+1)*tau/7;
      this.quad(brass,tint,[at(a,1,y),at(b,1,y),at(b,0.52,y+0.012),at(a,0.52,y+0.012)],0.73);
      this.quad(brass,tint,[at(a,0.52,y+0.012),at(b,0.52,y+0.012),[x,y+0.014,z],[x,y+0.014,z]],1.2);
    }
  }

  geometry(){
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(new Float32Array(this.positions),3));
    g.setAttribute('color',new BufferAttribute(new Uint8Array(this.colors.map(x=>Math.round(Math.min(1,x)*255))),3,true));
    g.setAttribute('uv',new BufferAttribute(new Float32Array(this.uv),2));
    g.setAttribute('surface',new BufferAttribute(new Uint8Array(this.surfaces),1));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// A single sampler for the painted parts. All other parts use the pond's own
// noise slopes in local wood grain and world coordinates so no board repeats.
const surfaces=/* glsl */ `
  vec2 yardXZ = vStWorld.xz;
  vec4 yardPore = texture2D(uNoise, yardXZ * 0.67 + 0.34);
  vec4 yardWear = texture2D(uNoise, yardXZ * 0.16);
  float patchiness = yardPore.r * 0.38 + yardWear.r * 0.62;
  float age = smoothstep(0.38,0.58,patchiness);
  vec3 yardN = inverseTransformDirection(normal, viewMatrix);
  vec2 perturb = (yardPore.ba - 0.5) * 0.15;
  if (vSurface < 0.5) {
    // Quarter-sawn timber. Long fibres bend around the darker knots.
    vec2 strip = vMapUv + vec2(dot(yardXZ, vec2(.056,.31)),
                       (yardWear.g - .5)*.15 + .26*(yardPore.r-.5));
    vec4 grain = texture2D(uNoise, strip * vec2(0.19, 1.72));
    float veins = smoothstep(0.34, 0.63, grain.r * 0.65 + texture2D(uNoise,strip*vec2(.095,.97)).r*.35);
    diffuseColor.rgb *= mix(vec3(0.7,0.66,0.72),vec3(1.29,1.22,1.1),veins);
    diffuseColor.rgb *= mix(vec3(.52,.68,.75),vec3(1.15,1.03,.90),age);
    perturb += (grain.ba - .5) * .18;
    roughnessFactor = mix(.33,.76,age);
  } else if (vSurface < 1.5) {
    // Tarnish gathers in the sockets and in recesses.
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.044,.104,.091),.58*(1.-age));
    metalnessFactor = .36;
    roughnessFactor = mix(.57,.31,age);
  } else if (vSurface < 3.5) {
    float fired = 1.0 - step(2.5,vSurface);
    diffuseColor.rgb *= mix(vec3(.52,.59,.65),vec3(1.19,1.11,1.02),age);
    diffuseColor.rgb *= .76+yardPore.r*.50;
    perturb *= mix(2.1,.85,fired);
    roughnessFactor = mix(.82,.48,fired) + .09*age;
  } else {
    vec3 printColor = texture2D(map,vMapUv).rgb;
    diffuseColor.rgb *= printColor;
    if (vSurface < 4.5) {
      float threads = texture2D(uNoise,yardXZ*vec2(.82,5.5)).r;
      diffuseColor.rgb *= (0.75+threads*.50)*mix(.81,1.12,age);
      roughnessFactor = .83;
      perturb += (yardWear.ba - .5) * .22;
    } else {
      // Champlevé. Derive the bevel in metres, so rotating the camera
      // changes the specular side of each engraved line.
      float brightness = dot(printColor,vec3(.44,.44,.12));
      float relief = max(.0,brightness-.07)*.033;
      vec2 x=dFdx(yardXZ), z=dFdy(yardXZ);
      float det=x.x*z.y-x.y*z.x;
      vec2 bevel = (dFdx(relief)*vec2(z.y,-z.x) + dFdy(relief)*vec2(-x.y,x.x)) / (det < 0. ? min(det,-1e-7) : max(det,1e-7));
      perturb += clamp(bevel,vec2(-.75),vec2(.75));
      if(vSurface < 5.5){
        roughnessFactor = .26 + .18*(1.-age);
        diffuseColor.rgb *= .82+.3*age;
      } else {
        float oxide = smoothstep(.45,.6,patchiness+.11*(.28-brightness));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.027,.138,.125),oxide*.81);
        roughnessFactor = .33+.31*oxide;
        metalnessFactor = mix(.41,.16,oxide);
      }
    }
  }
  yardN = normalize(yardN - vec3(perturb.x,0.,perturb.y));
  normal = normalize((viewMatrix*vec4(yardN,0.)).xyz);
`;

// Foot traffic clears the centre and the inlaid markers. Drifts remain on
// rough stone, between boards and outside the often-used parts of the deck.
// Reuse the two snow samples from stylized.ts to preserve the wind direction.
const drifts=/* glsl */ `
  float sheltered = smoothstep(5.6,10.8,length(vStWorld.xz)+4.3*(stFar.g-.5));
  float swept = smoothstep(.544,.67,stGrit);
  float density = mix(.053+.81*swept,.93,sheltered);
  if (abs(vSurface-1.)<.5 || vSurface>3.5) density *= .39;
  stCover *= density;
  stSnow *= .53+.47*density;
`;

/** The height just above the film of water, and how flat everything gets that stands out of it. */
const LAID = { from: 0.0132, flat: 0.38 };
/** Lowers the inlay until the warnings of every foe lie on top of it. It is drawn with the bevels it was cut with, so the light still finds them. */
export function settle(inlay: BufferGeometry): BufferGeometry {
  const at=inlay.getAttribute('position');
  for(let i=0;i<at.count;i++){
    const y=at.getY(i);
    if(y>LAID.from)at.setY(i,LAID.from+(y-LAID.from)*LAID.flat);
  }
  return inlay;
}

export function finishYard(ctx:RenderContext, yard:Yard, canvas:HTMLCanvasElement|Texture){
  const map=canvas instanceof Texture?canvas:new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  const mat=stylize(new MeshStandardMaterial({map,vertexColors:true}),ctx.env,{detail:0.38,snow:true,rim:0.13,lamp:0.72});
  const shade=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'/yard';
  mat.onBeforeCompile=(shader,renderer)=>{
    shade.call(mat,shader,renderer);
    shader.vertexShader='attribute float surface; varying float vSurface;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\n vSurface=surface;');
    shader.fragmentShader=`varying float vSurface; uniform vec4 uHoles[${ICE.hole.most}];\n`+
      shader.fragmentShader.replace('#include <map_fragment>',`
        for (int i=0;i<${ICE.hole.most};i++){
          vec4 hole = uHoles[i];
          if(hole.w>0.0 && distance(vStWorld.xz,hole.xy)<hole.z*hole.w+0.08) discard;
        }
      `).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n'+surfaces)
        .replace('vec2 stDrift =',drifts+'vec2 stDrift =');
  };
  const mesh=new Mesh(settle(yard.geometry()),mat);
  mesh.receiveShadow=true;
  return mesh;
}
