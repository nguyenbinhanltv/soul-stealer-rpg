import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { kilnMouths } from '../../game/workshops/route';
import type { Site } from '../../game/workshops/types';
import { racks } from './paperMill';
import type { Yard } from './yard';

export type Point = [number, number, number];
const tau = Math.PI * 2;
const ink = 0x262130, wood = 0x6a3d2c, dark = 0x432c2c, clay = 0x90523e;
const gold = 0xd4aa61, rush = 0xad885c, celadon = 0x597368;
const ember = 0xffc567;

/** One flat-shaded, vertex-painted mesh per moving assembly. No geometry or
 * material per tile, roof batten, wheel paddle or pot. Dimensions are metres. */
export class Form {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private tint = new Color();

  triangle(paint: number, a: Point, b: Point, c: Point) {
    this.xyz.push(...a, ...b, ...c);
    const { r, g, b: blue } = this.tint.setHex(paint);
    this.rgb.push(r, g, blue, r, g, blue, r, g, blue);
  }

  quad(paint: number, a: Point, b: Point, c: Point, d: Point) {
    this.triangle(paint, a, b, d);
    this.triangle(paint, b, c, d);
  }

  beam(paint: number, a: Point, b: Point, width: number, depth = width) {
    const axis = new Vector3().subVectors(new Vector3(...b), new Vector3(...a)).normalize();
    const u = new Vector3();
    if (Math.abs(axis.z) > 0.999) u.set(1, 0, 0);
    else u.set(-axis.y, axis.x, 0).normalize();
    const v = new Vector3().crossVectors(axis, u).multiplyScalar(depth / 2);
    u.multiplyScalar(width / 2);
    const face = (p: Point) => {
      const corner = (du: number, dv: number): Point =>
        [p[0] + du * u.x + dv * v.x, p[1] + du * u.y + dv * v.y, p[2] + du * u.z + dv * v.z];
      return [corner(1, 1), corner(-1, 1), corner(-1, -1), corner(1, -1)] as const;
    };
    const start = face(a), end = face(b);
    this.quad(paint, ...start);
    this.quad(paint, ...end);
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      this.quad(paint, start[i], start[next], end[next], end[i]);
    }
  }

  /** Revolution about Y. Each row is a height, radius and colour up to the next row. */
  turn(x: number, y: number, z: number, rows: [number, number, number][], sides = 12) {
    for (let i = 0; i < sides; i++) {
      const point = (edge: number, row: number): Point => {
        const [h, r] = rows[row], angle = (i + edge) * tau / sides;
        return [x + r * Math.sin(angle), y + h, z + r * Math.cos(angle)];
      };
      for (let j = 0; j < rows.length - 1; j++) {
        const a = point(0, j), b = point(1, j), c = point(1, j + 1), d = point(0, j + 1);
        if (rows[j][1]) this.triangle(rows[j][2], a, b, d);
        if (rows[j + 1][1]) this.triangle(rows[j][2], b, c, d);
      }
    }
  }

  hoop(x: number, y: number, z: number, r: number, weight: number, paint: number, arc = tau) {
    const count = Math.ceil(32 * arc / tau);
    const p = (radius: number, angle: number): Point => [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z];
    for (let i = 0; i < count; i++) {
      const a = i * arc / count, b = (i + 1) * arc / count;
      this.quad(paint, p(r, a), p(r, b), p(r - weight, b), p(r - weight, a));
    }
  }

  /** Tapered timber or bamboo between two joints. End grain can be capped. */
  rod(paint:number, a:Point, b:Point, radius:number, end=radius, sides=6, caps=false) {
    const axis=new Vector3().subVectors(new Vector3(...b),new Vector3(...a)).normalize();
    const u=new Vector3();
    if(Math.abs(axis.z)>.999)u.set(1,0,0);
    else u.set(-axis.y,axis.x,0).normalize();
    const v=new Vector3().crossVectors(axis,u);
    const edge=(p:Point, d:number, i:number):Point=>{
      const cos=Math.cos(i*tau/sides)*d, sin=Math.sin(i*tau/sides)*d;
      return [p[0]+u.x*cos+v.x*sin,p[1]+u.y*cos+v.y*sin,p[2]+u.z*cos+v.z*sin];
    };
    for(let i=0;i<sides;i++){
      const l=edge(a,radius,i),r=edge(a,radius,i+1),top=edge(b,end,i),next=edge(b,end,i+1);
      if(end)this.quad(paint,l,r,next,top);else this.triangle(paint,l,r,b);
      if(caps){this.triangle(paint,a,r,l);if(end)this.triangle(paint,b,top,next)}
    }
  }

  geometry() {
    const result = new BufferGeometry();
    result.setAttribute('position', new BufferAttribute(new Float32Array(this.xyz), 3));
    result.setAttribute('color', new BufferAttribute(new Uint8Array(this.rgb.map(v=>Math.round(v*255))), 3, true));
    result.computeVertexNormals();
    return result;
  }
}

export function light(set: Form, lit: Form, x: number, y: number, z: number) {
  set.beam(ink, [x, y - 0.56, z], [x, y + 0.72, z], 0.048);
  lit.turn(x, y, z, [[-0.35, 0.15, ember], [-0.24, 0.29, 0xffdc87], [0.24, 0.29, ember], [0.35, 0.15, 0]], 8);
  for (const dy of [-0.34, 0.34]) set.beam(dark, [x, y + dy - 0.04, z], [x, y + dy + 0.04, z], 0.35);
}

/** Two hoops and sixteen paddles with water cups between them. */
export function waterwheel(wheel: Form) {
  for (const depth of [-0.35, 0.35]) {
    wheel.hoop(0, 0, depth, 2.86, 0.25, wood);
    wheel.hoop(0, 0, depth + 0.01, 2.82, 0.036, gold);
    wheel.hoop(0, 0, depth, 1.13, 0.15, rush);
  }
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    const at = (r: number): Point => [Math.cos(a) * r, Math.sin(a) * r, 0];
    wheel.beam(rush, at(0.21), at(2.78), 0.13, 0.32);
    wheel.beam(i % 2 ? wood : clay, at(2.59), at(3.12), 0.15, 0.95);
    wheel.beam(dark, at(3.07), at(3.16), 0.22, 0.99);
    wheel.triangle(gold, [0, 0, 0.52], [Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.52],
      [Math.cos(a + tau / 16) * 0.58, Math.sin(a + tau / 16) * 0.58, 0.52]);
  }
  wheel.hoop(0, 0, 0.53, 0.48, 0.12, dark);
}

function ovens(set: Form, lit: Form) {
  // Aperture and chimney are part of the Blender vault. These three recessed
  // grates keep the attack origins distinguishable even from directly above.
  for (const { x, z } of kilnMouths) {
    set.turn(x, 0, z, [[-0.18, 1.23, wood], [0.07, 1.07, rush], [0.09, 0.92, dark], [0.01, 0, 0]]);
    lit.turn(x, 0, z, [[0.045, 0, 0xe7ad62], [0.065, 0.68, 0]]);
    for (let i = -2; i <= 2; i++) set.beam(ink, [x + i * 0.27, 0.085, z - 0.59], [x + i * 0.27, 0.085, z + 0.59], 0.065);
  }
}

/** Two loose strings of lanterns join the high flagstaffs above the bank.
 * The main stage is part of the Blender pack. No pillars on the walking area. */
function theatre(set:Form,lit:Form){
  for(const s of [-1,1]){
    const p=(t:number):Point=>[s*(7.12+7.89*t),3.35-4.36*t*(1-t),-14.77+7.738*t-.94*Math.sin(t*Math.PI)];
    // The cords are lowered between the standards. Small bamboo mounting posts
    // keep the flame above the heads of the two carp at the outer gates.
    for(const t of [0,1]){
      const [x,y,z]=p(t);
      set.rod(wood,[x,-.4,z],[x,y+.246,z],.115,.079,8,true);
      for(const h of [1.423,2.84,y+.134])set.rod(gold,[x,h,z],[x,h+.085,z],.125);
    }
    for(let k=0;k<24;k++){
      set.rod(dark,p(k/24),p((k+1)/24),.029);
      if(k%6===3){
        const [x,y,z]=p(k/24);
        light(set,lit,x,y-.513,z);
      }
    }
  }
}

function bronze(set: Form, lit: Form) {
  for(const side of [-1,1]){
    for(const [i,a] of [.394,.673,1.035,1.343].entries()){
      const x=16.992*Math.sin(a)*side,z=-16.992*Math.cos(a);
      const r=[1.814,1.29,1.665,1.05][i];
      set.turn(x,0,z,[[-.27,r*1.13,dark],[.135,r*1.134,celadon],
        [.219,r*1.162,gold],[.306,r*1.142,dark],[.306,0,0]],14);
      const xx=x-side*Math.sin(a)*(r+.18),zz=z+Math.cos(a)*(r+.18);
      set.turn(xx,0,zz,[[-.1,.321,dark],[.128,.302,wood],[.45,.185,gold],[.51,.31,0]],10);
      light(set,lit,xx,.849,zz);
      set.rod(gold,[xx,1.173,zz],[xx,1.619,zz],.137,.028,7);
    }
  }
  // The lintel and gong use their own indexed surfaces.
  for(let i=-6;i<=6;i++){
    const x=.673*i;
    const lip=Math.abs(i)>4?-14.96:-15.325;
    set.beam(0x5b5249,[x,-.012,-18.45],[x,-.012,lip],.642,.58);
    set.beam(0x857465,[x,.275,-18.417],[x,.275,lip],.642,.123);
  }
}

export const skyline: Record<Site, (set: Form, lit: Form, panels: Yard) => void> = { paper: racks, kiln: ovens, puppet: theatre, drum: bronze };
