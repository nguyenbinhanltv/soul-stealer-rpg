import { afterEach,expect,it,vi } from 'vitest';
import { portable,importProfile } from '../src/storage/portable';
import { saveNamed, library, trained } from '../src/engine/loadouts';
afterEach(()=>vi.unstubAllGlobals());
it('round-trips named builds and personal stats without credentials, rejects malformed imports',async()=>{
  const data=new Map([['hon-kiem.ticket','SECRET'],['hon-kiem.arms','pair']]);
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)});
  saveNamed('North',{blade:'crush'});
  trained({wave:1,blade:'crush',biome:'spring',safe:true},12,3);
  const raw=portable();
  expect(raw).not.toContain('SECRET');
  data.clear();
  await expect(importProfile(raw.replace('crush','invalid'),'rules')).rejects.toThrow();
  expect(data.size).toBe(0);
  await importProfile(raw,'rules');
  expect(library()[0]).toMatchObject({name:'North',parries:3,best:12});
});
