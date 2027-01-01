/** Hand-cut profiles on a long sheet. Coordinates here are in centimetres, so
 * the fish and bamboo keep their line weights on a drying frame or a walkway. */
import { sampler, tau } from './yard';

type Brush = CanvasRenderingContext2D;
const soot='#293038', indigo='#405762', rust='#a14332', gold='#cfaa66', ivory='#dfc9a2';

function cut(c: Brush, path: string, fill: string, edge=soot, width=1.2) {
  const shape=new Path2D(path);
  c.fillStyle=fill;c.fill(shape);
  if(width){c.lineWidth=width;c.strokeStyle=edge;c.stroke(shape);}
}

function stroke(c: Brush, path:string, color=soot, width=1) {
  c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path));
}

/** Brocade border. The two colours are deliberately slightly out of register. */
function hem(c:Brush,side:number){
  c.save(); c.scale(side,1);c.translate(147,-1050);
  c.fillStyle='#314148';c.fillRect(0,0,23,2100);
  c.strokeStyle='#b59662';c.lineWidth=1.4;
  c.strokeRect(4,0,11,2100);
  c.translate(9,0);
  for(let i=0;i<96;i++){
    stroke(c,'M-5 0 L4 11 -5 22 M0 6 L-4 11 0 16',gold,1);
    c.translate(0,22);
  }
  c.restore();
}

/** Thin and thick ends, cut together. */
function leaf(c:Brush,x:number,z:number,a:number,length:number,colour:string,width=1){
  c.save();c.translate(x,z);c.rotate(a);c.scale(length*width/48,length/48);
  cut(c,'M0 0 Q-11 -20 12 -48 Q4 -29 5 -22 Q6 -6 0 0',colour,colour,0);
  c.restore();
}

function bamboo(c:Brush,sign:number,z:number,size:number,rand:()=>number){
  c.save();c.translate(155*sign,z);c.scale(-sign*size,size);c.rotate(.32);
  for(let i=0;i<5;i++){
    const width=6-i*.67;
    c.fillStyle=i>2?indigo:soot;c.fillRect(-width,0,width*2,-56);
    stroke(c,'M-4 -2 Q-3 -24 -4 -55','#f0d7ad73',1.6);
    c.translate(0,-57);c.rotate(.07+rand()*.13);
    stroke(c,'M-8 4 Q-3 -1 8 2',soot,3.2);
    if(i%2===0){
      stroke(c,'M3 1 Q25 -14 43 -4 Q57 7 85 10',soot,2.4);
      stroke(c,'M35 -5 Q40 -16 61 -21',soot,1.5);
      for(let j=0;j<8;j++){
        const u=rand();
        leaf(c,17+66*u,u<.33?-4:u*21-8,.54+rand()*2.48,28+rand()*40,j%3?soot:indigo);
      }
    }
  }
  c.restore();
}

function seal(c:Brush,x:number,z:number,angle:number){
  c.save();c.translate(x,z);c.rotate(angle);
  c.lineWidth=1.5;c.strokeStyle=rust;c.strokeRect(-16,-16,32,32);
  c.fillStyle=rust;c.fillRect(-13,-13,26,26);
  stroke(c,'M-10 10 V-10 H-2 V1 H-6 V8 M9 -9 H2 V-2 H8 V9 H-1 V5',ivory,2.5);
  c.restore();
}

function hills(c:Brush,z:number,rand:()=>number){
  c.save();c.translate(0,z);
  c.fillStyle='#bb5337';c.beginPath();c.arc(45,-34,39,0,tau);c.fill();
  for(let row=0;row<5;row++){
    const y=20+row*32, peak=(x:number)=>y-48*Math.cos(x*.027+row*1.47)-20*Math.sin(x*.07)-6*Math.sin(x*.16);
    const grad=c.createLinearGradient(0,y-68,0,y+68);
    grad.addColorStop(0,row<2?'#637775':indigo);grad.addColorStop(.7,'#77837ab3');grad.addColorStop(1,'#acaa8a00');
    c.beginPath();c.moveTo(-164,y+70);
    for(let x=-164;x<=164;x+=2)c.lineTo(x,peak(x)+rand()*7);
    c.lineTo(164,y+70);c.fillStyle=grad;c.fill();
    c.globalAlpha=.45;
    for(let i=0;i<52;i++){
      const x=rand()*330-165,h=peak(x)+4;
      c.beginPath();c.moveTo(x,h);c.quadraticCurveTo(x-8,h+25,x+6,h+20+rand()*28);
      c.lineWidth=.4+rand()*1.1;c.strokeStyle=i%3===1?'#e8d4af':indigo;c.stroke();
    }
    c.globalAlpha=1;
  }
  c.translate(12,180);
  cut(c,'M-47 0 Q5 12 53 -6 Q41 9 27 10 L-21 10 Q-32 10 -47 0',soot);
  cut(c,'M-27 -2 Q-22 -21 -11 -21 H9 Q18 -21 23 4 L-27 3',rust);
  stroke(c,'M19 2 L14 -84 M-14 -3 Q-11 -21 -4 -20 M5 -1 Q6 -12 0 -21 M15 5 L59 18',soot,2.3);
  cut(c,'M17 -78 L46 -66 L17 -58',rust);
  for(let i=0;i<30;i++){
    const x=rand()*220-110,y=rand()*45+13;
    c.fillStyle=i%2===0?indigo:'#a27a56';c.fillRect(x,y,6+rand()*28,rand()*2);
  }
  c.restore();
}

function carp(c:Brush,x:number,z:number,angle:number,red:boolean){
  c.save();c.translate(x,z);c.rotate(angle);
  const scale=red?rust:indigo, edge=red?'#633529':soot;
  // Water arcs open away from the nose.
  for(let i=0;i<5;i++){
    c.beginPath();c.ellipse(0,-57,41+i*12,23+i*9,-.3,2.95,6.13);
    c.lineWidth=i%2?.75:2.15;c.strokeStyle=red?'#b38253':'#77827a';c.stroke();
  }
  cut(c,'M16 89 Q19 127 -46 171 Q-22 141 -25 122 Q-71 136 -94 116 Q-32 119 1 89',scale,edge,2.6);
  for(let i=0;i<7;i++){
    stroke(c,`M${5+i} 95 Q-9 ${109+i*4} ${-67+i*7} ${121+i*3}`,ivory,1.5);
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    cut(c,'M21 -14 Q81 -2 70 48 Q49 44 27 16 M24 35 Q55 52 47 77 Q34 76 22 58',scale,edge,2);
    for(let i=0;i<5;i++)stroke(c,`M22 ${-12+4*i} Q${54-i*3} 12 ${66-i*3} ${38-i*3}`,ivory,1.3);
    stroke(c,'M8 -78 Q27 -93 49 -76 T71 -86',edge,2.5);
    c.restore();
  }
  const body='M-16 -76 C-56 -48 -37 1 -9 38 Q19 73 -4 100 Q1 99 12 103 C60 44 43 -55 15 -76 Q-1 -88 -16 -76';
  cut(c,body,'#decba2',edge,4);
  c.save();c.clip(new Path2D(body));
  cut(c,'M-32 -28 Q-14 -51 9 -18 Q17 -34 40 -29 L50 -7 Q9 20 12 33 T-16 65 L-40 12 M12 66 Q40 60 33 18 L50 70 L6 107 L-10 101',scale,edge,1.3);
  for(let j=0;j<12;j++){
    for(let i=-4;i<=4;i++){
      const u=i*14+(j%2)*7,h=-27+j*10;
      stroke(c,`M${u} ${h} q7 14 14 0`,j%3===0?gold:edge,1.5);
    }
  }
  c.restore();
  cut(c,'M-18 -70 Q-5 -88 17 -65 Q34 -50 9 -48 Q-10 -41 -18 -70',scale,edge);
  stroke(c,'M-36 -34 Q0 -13 33 -34 M-12 -74 Q0 -69 12 -74',edge,2);
  for(const s of [-1,1]){
    c.beginPath();c.arc(s*23,-55,5.6,0,tau);c.fillStyle=soot;c.fill();
    c.fillStyle=ivory;c.fillRect(s*23,-58,2.8,2.8);
  }
  c.restore();
}

function lotus(c:Brush,x:number,z:number,a:number,scale:number){
  c.save();c.translate(x,z);c.rotate(a);c.scale(scale,scale);
  for(let i=-3;i<=3;i++){
    c.save();c.rotate(i*.45);
    cut(c,'M0 0 Q-36 -25 0 -77 Q31 -24 0 0',i%2===0?'#b05a41':'#d79268','#6a4135',2.4);
    stroke(c,'M-2 -4 Q-9 -27 0 -68 M0 -5 Q12 -29 0 -57','#f2cb88',1.2);
    c.restore();
  }
  cut(c,'M-21 -7 Q0 -35 21 -7 Q0 6 -21 -7',gold);
  for(let i=-2;i<=2;i++){
    c.beginPath();c.arc(i*6,-12+i*i,1.9,0,tau);c.fillStyle=soot;c.fill();
  }
  c.restore();
}

export function paperPrint(low:boolean){
  const canvas=document.createElement('canvas');
  canvas.width=low?256:352;
  canvas.height=low?1536:2112;
  const c=canvas.getContext('2d')!,rand=sampler(583);
  c.translate(canvas.width/2,canvas.height/2);
  c.scale(canvas.width/340,canvas.height/2100);
  const wash=c.createLinearGradient(-170,0,170,0);
  for(const [t,color] of [[0,'#82644b'],[.12,'#b89868'],[.35,'#d5bd90'],[.66,'#d1b881'],[.92,'#ba9f71'],[1,'#80624a']] as const)wash.addColorStop(t,color);
  c.fillStyle=wash;c.fillRect(-170,-1050,340,2100);
  c.save();c.beginPath();c.rect(-145,-1044,290,2088);c.clip();
  hills(c,-876,rand);
  bamboo(c,-1,-389,.94,rand);bamboo(c,1,-524,.52,rand);
  lotus(c,66,-323,.21,1.32);lotus(c,-12,-274,-.4,.66);
  for(let i=0;i<9;i++)leaf(c,73,-238,1.42+rand()*4.2,51+rand()*63,i%2?indigo:soot,2);
  carp(c,40,-105,.44,false);
  carp(c,-36,118,-2.72,true);
  bamboo(c,1,520,.88,rand);bamboo(c,-1,717,.9,rand);
  lotus(c,-64,416,-.31,1.4);
  hills(c,772,rand);
  seal(c,-87,-200,-.08);seal(c,90,170,.064);seal(c,76,659,-.05);
  for(let i=0;i<1800;i++){
    const x=rand()*290-145,y=rand()*2100-1050;
    c.fillStyle=i%3?'#ffeece38':'#46271845';c.fillRect(x,y,.5+rand()*1.8,rand()*4);
  }
  c.restore();
  for(const s of [-1,1]){
    hem(c,s);c.fillStyle='#775640';c.fillRect(s*140,-1050,1.5,2100);
  }
  return canvas;
}
