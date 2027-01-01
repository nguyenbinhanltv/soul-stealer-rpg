import { LANTERNS } from '../../game/config';
import type { Form, Point } from './sceneryForms';
import { sampler, tau, type Yard } from './yard';

const brown=0x57312b, wood=0x87543a, wheat=0xb28147, straw=0xc7a35f, black=0x281f2d, red=0x932f28;
const cream=0xe3d1a0;

/** Slatted basket, the bark soaking inside it and the long handles of the paddles. */
function vat(set:Form,x:number,y:number,z:number,r:number,side:number){
  set.turn(x,y,z,[[0,r*.76,brown],[r*.21,r*.84,black],[r*.28,r*.86,wood],[r, r*.99,brown],[r*1.12,r*1.02,straw],
    [r*1.14,r*.89,black],[r*.91,r*.88,0x506355],[r*.91,0,0]],14);
  for(let i=0;i<14;i++){
    const a=i*tau/14,s=Math.sin(a)*r,c=Math.cos(a)*r;
    set.rod(i%3===0?0x84502c:0xad8052,[x+.85*s,y+.27*r,z+.85*c],[x+s,y+r,z+c],r*.044);
  }
  for(let i=0;i<2;i++) {
    const a:Point=[x+r*(i-.5),y+.86*r,z], b:Point=[x+side*(.13+.53*i)*r,y+r*(2.51+i*.19),z+.15*r];
    set.rod(i?straw:brown,a,b,.064,.044,7,true);
    set.beam(wheat,b,[b[0]+r*.29*side,b[1]+r*.42,b[2]],.2,.045);
  }
}

function rackLight(set:Form,lit:Form,x:number,y:number,z:number){
  set.rod(black,[x,y+.81,z],[x,y-.56,z],.023);
  set.turn(x,y,z,[[-.77,0,red],[-.43,.06,straw],[-.38,.19,brown],[-.29,.19,0],[.28,.16,red],[.34,.2,black],[.41,.15,black],[.41,0,0]],10);
  lit.turn(x,y,z,[[-.32,.17,0xe68037],[-.16,.28,0xffb65a],[.16,.28,0xffd78c],[.32,.17,0]],10);
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    const p=(h:number,r:number):Point=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)];
    set.rod(wood,p(-.3,.18),p(-.16,.283),.012);
    set.rod(wood,p(-.16,.283),p(.16,.283),.012);
    set.rod(wood,p(.16,.283),p(.3,.18),.012);
  }
}

/** Printing frames. The hanging, wind-bent paper shares the floor's stamp atlas. */
export function racks(set:Form,lit:Form,panels:Yard){
  const rand=sampler(404);
  for(const sign of [-1,1]){
    for(const side of [-.46,.46]){
      set.beam(brown,[0,2.69,-16.86+side],[sign*2.16,-.1,-16.86+side],.22);
      set.beam(wood,[0,2.61,-16.86+side],[sign*1.48,.04,-16.86+side],.13);
    }
    for(const row of [0,1]){
      const left=sign*(row?10.85:3.75),z=row?-11.42:-15.78;
      const slope=row?.92:.464,top=row?2.86:3.67;
      const frame=(w:number,h:number,d=0):Point=>[left+sign*w,h,z+slope*w+d];
      const end=row?4.42:6.68;
      // Working decks run below the screens. Keep their front posts outside the arena.
      for(let i=0;i<5;i++)set.beam(i%2?wood:brown,frame(-.16,.37,-.69+i*.32),frame(end+.19,.37,-.69+i*.32),.12,.303);
      for(const w of [0,end]){
        set.rod(brown,frame(w,-.2),frame(w,top+.35),.16,.12,8,true);
        set.rod(straw,frame(w,top+.24),frame(w,top+.33),.153);
        set.rod(wheat,frame(w,1.62),frame(w,.27,-.87),.07);
        for(const h of [.52,.61,top-.17,top-.1])set.rod(straw,frame(w,h),frame(w,h+.05),.155);
      }
      set.rod(wood,frame(-.37,top),frame(end+.37,top),.094,.087,8,true);
      set.rod(wheat,frame(0,.67),frame(end,.67),.055);
      set.rod(brown,frame(-.22,top+.19,-.1),frame(end+.22,top+.19,-.1),.051);
      rackLight(set,lit,...frame(.04,top-.58,.24));
      for(let i=0;i<(row?4:6);i++){
        const start=.27+i*1.08,fall=.9+.36*rand()+((!row && i>3)||row&&i===0?.55:0);
        const colour=[0xfff3dd,0xf1ebdd,0xd5d8d8,0xe7d3b7][(i+row)%4];
        const v=[.98,.69,.54,.86,.43,.24][sign<0?i:5-i];
        const sheet=(u:number,t:number)=>frame(start+u*.9,(top-.06)*(1-t)+t*fall+.025*Math.sin(u*5+i)*t,
          .12+t*t*(.135+Math.sin(i*6.82+u)*.14)+.034*Math.sin(u*7+i));
        for(let band=0;band<5;band++){
          const a=band/5,b=(band+1)/5;
          for(let fold=0;fold<3;fold++){
            const l=fold/3,r=(fold+1)/3;
            panels.quad(Math.round(top*20),colour,[sheet(l,a),sheet(r,a),sheet(r,b),sheet(l,b)],1,
              [[l,v-a*.23],[r,v-a*.23],[r,v-b*.23],[l,v-b*.23]]);
          }
        }
        set.rod(wheat,sheet(-.016,0),sheet(1.016,0),.056);
        for(const u of [.15,.85])set.beam(black,sheet(u,-.07),sheet(u,.054),.045,.063);
      }
      const p=frame(row?2.35:1.3,.44,.225);
      vat(set,p[0],p[1],p[2],row?.48:.54,sign);
      if(!row)for(let i=0;i<5;i++){
        const a=frame(3.1,.51+i*.12,.41-.03*i),b=frame(4.6,.51+i*.12,.41-.03*i);
        set.rod(i%2?cream:0xc69d5e,a,b,.092,.092,8,true);
        for(const u of [3.5,4.2])set.rod(red,frame(u,a[1],.41-.03*i),frame(u+.084,a[1],.41-.03*i),.096);
      }
    }
    // The paper-making baskets stand on the same stones as the stop posts.
    for(const spot of LANTERNS){
      if(Math.sign(spot.x)!==sign)continue;
      const {x,z}=spot;
      if(Math.abs(x)<6){
        set.turn(x,0,z,[[.023,.55,brown],[.052,.58,wheat],[.088,.56,0]],12);
        for(let j=0;j<3;j++){
          const xx=x+sign*(.36+j*.064),h=.12+.062*j;
          set.rod(j===1?cream:straw,[xx,h,z-.28],[xx,h,z+.19],.053,.053,6,true);
        }
      }
    }
  }
}
