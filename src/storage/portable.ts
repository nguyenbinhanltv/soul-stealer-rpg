import { SCHOOL, migrate, readSchool } from './school';
import { compatible } from './compat';
import { MANUAL, validPages } from '../engine/manual';
import { validTotals } from '../engine/weekly';
import { records, validRush } from '../engine/rush';
import { backup, restore } from '../engine/profile';
import { LIBRARY, validBuild } from '../engine/loadouts';
import { HISTORY, slots, importLarge, readLarge } from './database';
import type { Entry } from '../engine/history';

const WEEK = 'hon-kiem.challenges.v1';
const sections = [SCHOOL,MANUAL,HISTORY, ...slots, WEEK, LIBRARY, ...records];
const small = ['settings','record','records','souls','duels','arms'].map(k=>'hon-kiem.'+k);
export const MAX_FILE = 5000000;
function validSchoolJSON(raw: string) {
  try { return !!migrate(JSON.parse(raw)); } catch { return false; }
}
export function portable() {
  const extra: Record<string,string> = {};
  for (const key of sections) {
    const data = key === HISTORY || slots.includes(key) ? readLarge(key) : localStorage.getItem(key);
    if (data && (key !== SCHOOL || validSchoolJSON(data))) extra[key] = data;
  }
  return JSON.stringify({...JSON.parse(backup()),version:2,extra});
}

const number = (n: number) => Number.isFinite(n) && n>=0;
function tape(text: string, max: number) {
  return typeof text === 'string' && text.length > 0 && text.length <= max && atob(text).length >= 3;
}
/** Left out by what is older than the callings. A name that this version does not know is no reason to turn down the whole file. */
const maybeCalling = (name: unknown) => name === undefined || typeof name === 'string';
function validRun(r: Entry) {
  return r && typeof r.rules === 'string' && maybeCalling(r.details?.calling) && Number.isSafeInteger(r.seed) &&
    [r.at,r.time,r.wave,r.points,r.taken,r.kills].every(number) && Number.isSafeInteger(r.ticks) && r.ticks>0 && r.ticks<=10_000_000 &&
    (!r.downfall || (typeof r.downfall.by === 'string' && typeof r.downfall.worst === 'string')) &&
    (r.tape === undefined || tape(r.tape,400000)) && Array.isArray(r.details?.blades) &&
    r.details.blades.every(b=>Array.isArray(b) && typeof b[0]==='string' && number(b[1])) &&
    Object.values(r.details.blessings ?? {}).every(number);
}
function valid(key:string, raw:string) {
  const v = JSON.parse(raw);
  if (key === HISTORY) return [v.mastery.slash,v.mastery.pierce,v.mastery.crush].every(number) &&
    Array.isArray(v.entries) && v.entries.length <= 10 && v.entries.every(validRun);
  if (slots.includes(key)) return typeof v.rules === 'string' && Number.isSafeInteger(v.seed) &&
    v.seed >= 0 && v.seed < 2**31 && Number.isSafeInteger(v.ticks) && v.ticks>0 && v.ticks<=216000 &&
    Number.isSafeInteger(v.wave) && v.wave>0 && maybeCalling(v.calling) && tape(v.tape,1000000);
  if (key === SCHOOL) return migrate(v) !== null;
  if (key === MANUAL) return validPages(v);
  if (records.includes(key)) return validRush(v);
  if (key === LIBRARY) return Array.isArray(v) && v.length <= 12 && v.every(validBuild);
  return (v.current === undefined || validTotals(v.current)) && (v.previous === undefined || validTotals(v.previous)) &&
    (v.target === undefined || [10,25,50,100].includes(v.target)) && Number.isInteger(v.week) && number(v.progress) && [v.days,v.medals].every(a=>Array.isArray(a) && a.length<=367 && a.every(Number.isSafeInteger));
}

export async function importProfile(raw:string, rules:string) {
  if (raw.length>MAX_FILE) throw Error('File too large');
  const v = JSON.parse(raw);
  if (v?.version===1) { restore(raw); return; }
  if (v?.game !== 'hon-kiem' || v.version!==2 || typeof v.extra !== 'object' || !v.extra || !v.data || typeof v.data !== 'object' || Array.isArray(v.data)) throw Error('Unsupported backup');
  const large: [string,string][] = [], local: [string,string][] = [];
  for (const key of sections) {
    const data = v.extra[key];
    if (data === undefined) continue;
    if (typeof data !== 'string' || !valid(key,data)) throw Error('Invalid save');
    if (key === SCHOOL && !readSchool()) throw Error('School profile needs a compatible version');
    if (slots.includes(key)) {
      const run = JSON.parse(data);
      if (!compatible(run.rules,rules,run.calling,run.vows)) continue;
    }
    (slots.includes(key) || key===HISTORY ? large : local).push([key,data]);
  }
  const previous = [...small,WEEK,LIBRARY,MANUAL,SCHOOL,...records].map(key => [key,localStorage.getItem(key)] as const);
  try {
    if (Object.keys(v.data).length) restore(JSON.stringify({game:v.game, version:1,data:v.data}));
    for (const [key,data] of local) localStorage.setItem(key,data);
    await importLarge(large);
  } catch(error) {
    for (const [key,value] of previous) {
      if (value===null) localStorage.removeItem(key);
      else localStorage.setItem(key,value);
    }
    throw error;
  }
}
