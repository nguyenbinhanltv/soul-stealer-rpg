import { expect, it } from 'vitest';
import { enroll, starter } from '../src/game/schoolBuild';
import { turnsAside } from '../src/game/parry';
import { exposure, justGuard } from '../src/game/schoolCombat';
import { createWorld } from '../src/game/world';
import { setAction, strikePlayer } from '../src/game/vitals';
import { turnBolts } from '../src/game/turning';
import { fireBolt } from '../src/game/hazards';
import { PLAYER, TICK } from '../src/game/config';
import { mayWindUp } from '../src/game/enemies/director';
import { Field, only } from './field';

function dojo(){
  const w=createWorld();
  w.state.phase='playing';
  w.state.school=enroll(starter(),true);
  return w;
}

it('armor consumes poise and health, breaks into stagger, and never defeats death',()=>{
  const w=dojo(), { player:p,school:s }=w.state;
  p.combo=2;
  p.drawn=false;
  p.slashLanded=false;
  setAction(p,'slash',.5);
  const hp=p.hp;
  strikePlayer(w,'husk',10,1,0);
  expect(p.hp).toBe(hp-10);
  expect(p.action).toBe('slash');
  expect(s!.poise).toBe(20);
  p.invulnLeft=0;
  strikePlayer(w,'husk',20,1,0);
  expect(p.action).toBe('hurt');
  expect(s!.breaks).toBe(1);
  p.invulnLeft=0;
  setAction(p,'slash',.5);
  strikePlayer(w,'husk',hp,1,0);
  expect(p.action).toBe('dead');
});

it('recovers poise after the delay and clears stagger',()=>{
  const f=new Field();
  f.sim.debug.school(starter(),true);
  const sheet=f.state.school!;
  sheet.poise=0;
  sheet.recoverAt=75;
  setAction(f.state.player,'hurt',.3);
  f.run(74*TICK);
  expect(sheet.poise).toBe(0);
  expect(f.state.player.action).not.toBe('hurt');
  f.run(80*TICK);
  expect(sheet.poise).toBe(30);
});

it('checks guard timing at the boundary and never chains a passive catch',()=>{
  const w=dojo(), {player:p,school:s}=w.state;
  setAction(p,'guard',.32);
  p.actionTime=7*TICK;
  expect(justGuard(s!,p)).toBe(true);
  p.actionTime+=TICK;
  expect(justGuard(s!,p)).toBe(false);
  setAction(p,'parry',.34);
  expect(justGuard(s!,p)).toBe(false);
  expect(s!.perfects).toBe(1);
});

it('returns a precisely met projectile harder, and a late one normally',()=>{
  const w=dojo(), {player:p,school:s}=w.state;
  setAction(p,'slash',.4);
  p.drawn=false;
  p.x=p.z=0;
  for(const time of [.14,.22]){
    p.actionTime=time;
    fireBolt(w,{id:31},'wisp',0,1,1,Math.PI,10,.3,5);
    turnBolts(w,0,3,1);
  }
  expect(w.state.returned[0].damage).toBeCloseTo(w.state.returned[1].damage*1.4);
  expect(s!.perfects).toBe(1);
});

it('keeps front, flank, rear and overlap distinct',()=>{
  expect([0,Math.PI/2,Math.PI].map(a=>exposure(a,0,1,1))).toEqual([2,1,0]);
  expect(exposure(0,0,0,0)).toBe(0);
});

it('gives the manually locked opponent priority within reach',()=>{
  const f=new Field();
  f.sim.debug.school(starter(),true);
  f.sheathe();
  const a=f.enemy('husk',0,1.5);
  const b=f.enemy('husk',0,1.8);
  f.state.lockId=b.id;
  f.tap({slash:true});
  expect(f.state.player.slashTarget).toBe(b.id);
  expect(a.id).not.toBe(b.id);
});

it('stages incoming attacks from behind while another foe winds up',()=>{
  const f=new Field();
  const a=f.enemy('husk',0,1.5);
  const b=f.enemy('husk',0,-1.8);
  f.state.player.facing=0;
  Object.assign(a,{attack:'claw',anim:'windup'});
  const w=dojo();
  w.state.enemies=[a,b];
  w.state.player.facing=0;
  w.state.player.x=w.state.player.z=0;
  expect(mayWindUp(w,b)).toBe(false);
  a.anim='idle';
  expect(mayWindUp(w,b)).toBe(true);
});

it('a clean dodge extends only its own i-frames once',()=>{
  const w=dojo(), p=w.state.player;
  p.dodgeLeft=p.invulnLeft=PLAYER.dashInvuln;
  strikePlayer(w,'husk',10,1,0);
  strikePlayer(w,'husk',10,1,0);
  expect(p.dodgeLeft).toBeCloseTo(PLAYER.dashInvuln+3*TICK);
  expect(only(w.events,'still')).toHaveLength(1);
});

it('spends focus at the next contact and limits riposte to one heal per active parry',()=>{
  const w=dojo();
  const sheet=w.state.school=enroll({...starter(),skills:['focus','riposte']},true);
  const p=w.state.player;
  const f=new Field();
  const foe=f.enemy('husk',0,1.6);
  w.state.enemies.push(foe);
  p.x=p.z=0;
  p.hp=40;
  const meet=(ticks:number)=>{
    Object.assign(foe,{hp:1000,anim:'windup',attack:'claw'});
    p.actionTime=ticks*TICK;
    expect(turnsAside(w,foe)).toBe(true);
  };
  setAction(p,'guard',.32);
  meet(7);
  expect(p.hp).toBe(42);
  meet(1);
  expect(p.hp).toBe(42);
  setAction(p,'guard',.32);
  meet(9);
  expect(p.hp).toBe(44);
  setAction(p,'guard',.32);
  meet(10);
  expect(sheet.focus).toBe(false);
  expect(sheet.perfects).toBe(2);
  expect(p.hp).toBe(44);
});
