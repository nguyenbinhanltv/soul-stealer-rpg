import { families, familyName, type Family, type Hero, type Preset, type Reward } from './build';
import type { Site } from './journey';
import type { Loadout } from './arts';
import { putAway, type Ref, type Slot } from './workshop';
import { profile } from './progression';
import { distance, places } from './shore';
import { requireRule } from './rules';
import { joined, numbered, say, thing, type Saying } from './say';
import { voiceOf } from './voice';

/** The optional marks of expansion-balance.md. They follow the total tu vi, never wait for a door
 * and never change damage, health or speed. Everything can be finished alone. */
export const milestones = { focus: 12600, spare: 15000, dare: 25500, crest: 48000 } as const;
export const goalMarks = [58000, 68000, 78000, 88000, 98000, 108000] as const;
export const paths = {
  hunt: ['Đường săn', 900, 'thông thạo phi kiếm'],
  craft: ['Đường nghề', 40, 'công nghề'],
  dock: ['Việc bến', 10, 'dấu việc'],
} as const;
export type Path = keyof typeof paths;
export const dares = [
  ['Một họ kiếm', 60, 'Hạ 60 quái bằng họ đã chọn trước khi họ kia hạ quá 20. Quái chết vì nhát chém không tính.'],
  ['Không vết xước', 1, 'Hạ Thạch Vệ mà không trúng đòn nào.'],
  ['Ba lần giữ cổng', 3, 'Phá Quỷ Môn đủ công ba lần liền. Đến muộn thì đếm lại.'],
] as const;
export const dareSlack = 20;
export const verses = [
  'Đường dài, kiếm nhẹ',
  'Trở về bến cũ',
  'Hôm nay không vội',
  'Tre nghiêng không gãy',
  'Lò nguội, tay còn ấm',
  'Một nhịp đỡ, một nhịp thở',
  'Bớt một chiêu, thêm một lối',
  'Người trước để lại đèn',
  'Chiêu đầu cũng là chiêu cuối',
] as const;
export const strokes = [
  ['Trúc non', '#a8cf86', 'goal', 2],
  ['Lụa mộc', '#d9b98c', 'goal', 4],
  ['Đồng hun', '#cf8a63', 'goal', 6],
  ['Trăng non', '#dfe6ff', 'mark', 3],
  ['Sao khuya', '#8fa6ee', 'mark', 12],
  ['Chuông cổ', '#dfc163', 'mark', 36],
] as const;
export const crestHue = { slash: '#fbdaea', pierce: '#cee5ff', crush: '#ffce80' };
export const pageLimit = 24;

export type Setup = { preset: Preset; refs?: Partial<Record<Slot, Ref>>; kit?: Loadout };
export type Goal = { path: Path; from: number; done?: number };
export type Leaf = Setup & { mark: number; verse: number; at: number };
export type Merits = {
  v: 1;
  focus?: Family;
  spare?: Setup;
  dare?: { kind: number; family?: Family; count: number; miss?: number };
  won: number[];
  goals: Goal[];
  pages: Leaf[];
  /** One page for each stretch before Quy Chân. `mark` is the number of the stretch. */
  trials?: Leaf[];
  tried?: { key: string; n: number };
};
export const newMerits = (): Merits => ({ v: 1, won: [0, 0, 0], goals: [], pages: [] });
export const merits = (h: Hero) => (h.journey?.active ? h.journey.merits : undefined);
/** Marks count only after the last door, however much has been gathered before it. */
export const marksOf = (h: Hero) => profile(h)?.marks ?? 0;
export const goalsDone = (b: Merits) => b.goals.filter((g) => g.done).length;
export const openVerses = (b: Merits) => 3 + goalsDone(b);
/** A full book gives up its lowest page, so only a newer mark may take the place. */
const lowestPage = (b: Merits) => (b.pages.length < pageLimit ? 0 : Math.min(...b.pages.map((p) => p.mark)));
/** The newest mark that can still be written down. */
export function openPage(h: Hero) {
  const b = merits(h);
  if (!b) return;
  for (let m = marksOf(h); m > lowestPage(b); m--) if (!b.pages.some((p) => p.mark === m)) return m;
}
export const strokeOpen = (h: Hero, i: number) => {
  const b = merits(h),
    s = strokes[i];
  return !!b && !!s && (s[2] === 'goal' ? goalsDone(b) : marksOf(h)) >= s[3];
};
export const crestOpen = (h: Hero, f: Family) =>
  !!merits(h) && h.xp >= milestones.crest && h.quests.includes('test-' + f);

/** From Hóa Kình to Quy Chân every stretch of tu vi asks for one page, written with a set unlike the last two. The long
 * way there then changes hands now and again. Roots and families change free of charge, so no new piece is ever needed. */
export const trial = { from: 18000, every: 3000, to: 108000, kills: 60 } as const;
const trialKey = (s: Setup) =>
  [s.preset.root, s.preset.weapon, s.preset.charm, [...s.preset.pair].sort().join('+'), s.kit?.art ?? 'none'].join('/');
export function trialState(h: Hero) {
  const b = merits(h);
  if (!b || h.xp < trial.from) return;
  const step = Math.floor((Math.min(h.xp, trial.to) - trial.from) / trial.every) + 1,
    written = b.trials ?? [],
    key = trialKey({ preset: h.presets[h.active], kit: h.journey?.arts?.kits[h.active] });
  // Only the stretch being walked can be written, so a long absence leaves no pile of pages to fill.
  if (written.some((p) => p.mark >= step)) return;
  const fresh = !written.slice(0, 2).some((p) => trialKey(p) === key),
    done = fresh && b.tried?.key === key ? Math.min(b.tried.n, trial.kills) : 0;
  return { step, key, fresh, done, ready: done >= trial.kills };
}

/** Counters that only grow, so a goal needs no ledger of its own and nothing is paid twice. */
export function tally(h: Hero, path: Path) {
  if (path === 'hunt') return families.reduce((n, f) => n + h.mastery[f], 0);
  if (path === 'craft') return h.journey?.bench?.skill.reduce((n, k) => n + k, 0) ?? 0;
  return h.journey?.story.marks ?? 0;
}
export const pathOpen = (h: Hero, path: Path) =>
  path === 'hunt' || !!h.journey?.features.includes(path === 'craft' ? 'jobs' : 'story');
export function goalState(h: Hero) {
  const b = merits(h);
  if (!b) return;
  const current = b.goals.find((g) => !g.done);
  const next = b.goals.length;
  if (!current)
    return { index: next, open: next < goalMarks.length && h.xp >= goalMarks[next], at: goalMarks[next], ready: false };
  const need = paths[current.path][1];
  const done = Math.min(need, Math.max(0, tally(h, current.path) - current.from));
  return { index: next - 1, current, done, need, ready: done >= need, open: false, at: goalMarks[next - 1] };
}
/** The next lesson of the pinned family, or nothing once its last one has been passed. */
export function focusTask(h: Hero): [id: string, text: string] | undefined {
  const f = merits(h)?.focus;
  if (!f) return;
  const n = h.mastery[f],
    name = voiceOf(h)(familyName[f]);
  if (n >= 48 && !h.quests.includes('test-' + f)) return ['dummy', 'Thử ' + name + ' tại hình nhân'];
  if (n >= 960) return h.quests.includes('master-' + f) ? undefined : ['dummy', 'Mở nét mực ' + name + ' tại hình nhân'];
  const next = n < 48 ? 48 : n < 240 ? 240 : 960;
  return ['', name + ' · còn ' + (next - n) + ' thông thạo tới ' + next];
}

export function snapshot(h: Hero): Setup {
  return structuredClone({
    preset: h.presets[h.active],
    refs: h.journey?.bench?.refs[h.active],
    kit: h.journey?.arts?.kits[h.active],
  });
}
export const setupText = (h: Hero, s: Setup) => {
  const p = s.preset;
  const weapon = { reed: 'Kiếm trúc', sun: 'Nhật kiếm', mist: 'Vũ kiếm' }[p.weapon as string] ?? 'Kiếm trúc';
  const v = voiceOf(h);
  return [v(p.root === 'focus' ? 'Phản Kiếm' : 'Lướt Kiếm'), v(weapon), p.pair.map((f) => v(familyName[f])).join(' và ')].join(' · ');
};
/** Every part was owned when it was written down. Pieces melted since then fall back to the original of that model. */
function wear(h: Hero, s: Setup) {
  const i = h.active,
    b = h.journey?.bench,
    arts = h.journey?.arts,
    copy = structuredClone(s);
  h.presets[i] = copy.preset;
  if (b) {
    putAway(b, i, 'weapon');
    putAway(b, i, 'charm');
    b.refs[i] = {};
    for (const slot of ['weapon', 'charm'] as const) {
      const ref = copy.refs?.[slot];
      if (
        ref &&
        b.items.some((it) => it.id === ref.id && it.model === copy.preset[slot] && it.lines[ref.line] !== undefined)
      )
        b.refs[i][slot] = ref;
    }
  }
  if (arts && copy.kit) arts.kits[i] = copy.kit;
}

/** Called with the reward itself, inside the transaction that pays it. */
export function meritLoot(h: Hero, r: Reward): Saying[] {
  const b = merits(h),
    d = b?.dare;
  if (!b || r.automatic || r.kind === 'lesson') return [];
  let note: Saying | undefined;
  const now = r.kind === 'mob' ? trialState(h) : undefined;
  if (now?.fresh && !now.ready) {
    b.tried = { key: now.key, n: now.done + 1 };
    if (b.tried.n >= trial.kills) note = say('receipts.trialReady', { step: now.step });
  }
  return joined(note, d && dareLoot(b, d, r));
}
function dareLoot(b: Merits, d: NonNullable<Merits['dare']>, r: Reward): Saying | undefined {
  if (d.kind === 0) {
    // Blades finish about a third of the kills of an ordinary hunt, and both fly at once. Only the balance can be aimed for.
    if (r.kind !== 'mob' || !r.family) return;
    if (r.family === d.family) d.count++;
    else if ((d.miss = (d.miss ?? 0) + 1) > dareSlack) d.count = d.miss = 0;
  } else if (d.kind === 1) {
    if (r.kind !== 'boss') return;
    d.count = r.untouched ? 1 : 0;
  } else {
    if (r.kind !== 'gate' && r.kind !== 'late') return;
    d.count = r.kind === 'gate' ? d.count + 1 : 0;
  }
  if (d.count < dares[d.kind][1]) return;
  b.won[d.kind]++;
  delete b.dare;
  return say('receipts.dareWon', { dare: numbered('dare', d.kind), n: b.won[d.kind] });
}

export function meritCommand(h: Hero, site: Site, arg: string, now: number): Saying {
  const b = merits(h);
  requireRule(b, 'refusals.meritsClosed');
  const forge = () => requireRule(site.area === 'shore' && distance(site, places.forge) <= 12, 'refusals.atForge');
  const need = (xp: number) => requireRule(h.xp >= xp, say('refusals.needXp', { xp }));

  const focus = /^focus:(slash|pierce|crush|off)$/.exec(arg);
  if (focus) {
    need(milestones.focus);
    if (focus[1] === 'off') delete b.focus;
    else b.focus = focus[1] as Family;
    return b.focus ? say('receipts.focusPinned', { family: thing(b.focus) }) : say('receipts.focusOff');
  }
  if (arg === 'spare:save' || arg === 'spare:swap') {
    need(milestones.spare);
    forge();
    const mine = snapshot(h);
    if (arg === 'spare:swap') {
      requireRule(b.spare, 'refusals.noSpare');
      wear(h, b.spare);
    }
    b.spare = mine;
    return say(arg === 'spare:save' ? 'receipts.spareSaved' : 'receipts.spareUsed');
  }
  const dare = /^dare:(off|[0-2])(?::(slash|pierce|crush))?$/.exec(arg);
  if (dare) {
    need(milestones.dare);
    if (dare[1] === 'off') {
      delete b.dare;
      return say('receipts.dareOff');
    }
    const kind = +dare[1];
    requireRule((kind === 0) === !!dare[2], 'refusals.chooseFamily');
    requireRule(kind !== 1 || h.quests.includes('lake'), 'refusals.bellForWarden');
    b.dare = { kind, count: 0, ...(dare[2] ? { family: dare[2] as Family } : {}) };
    return say('receipts.dareOn', { dare: numbered('dare', kind) });
  }
  const style = /^style:(crest|stroke):(slash|pierce|crush|[0-5])$/.exec(arg);
  if (style) {
    const [, kind, id] = style;
    const ok = kind === 'crest' ? families.includes(id as Family) && crestOpen(h, id as Family) : strokeOpen(h, Number(id));
    requireRule(ok, 'refusals.strokeClosed');
    h.style = kind + '-' + id;
    return kind === 'crest'
      ? say('receipts.crestOn', { family: thing(id as Family) })
      : say('receipts.strokeOn', { stroke: numbered('stroke', Number(id)) });
  }
  const pick = /^goal:(hunt|craft|dock)$/.exec(arg);
  if (pick) {
    const path = pick[1] as Path,
      state = goalState(h)!;
    requireRule(pathOpen(h, path), 'refusals.pathShut');
    if (state.current) {
      requireRule(!state.ready && state.current.path !== path, 'refusals.onThisPath');
      Object.assign(state.current, { path, from: tally(h, path) });
    } else {
      requireRule(state.open, state.at ? say('refusals.needXp', { xp: state.at }) : 'refusals.goalsAll');
      b.goals.push({ path, from: tally(h, path) });
    }
    return say('receipts.goal', { n: b.goals.length, path: thing(path) });
  }
  if (arg === 'claim') {
    const state = goalState(h)!;
    requireRule(state.current && state.ready, 'refusals.goalNotYet');
    state.current.done = now;
    const n = goalsDone(b),
      stroke = strokes.findIndex((s) => s[2] === 'goal' && s[3] === n),
      won = { n, verse: numbered('verse', 2 + n) };
    return stroke < 0 ? say('receipts.goalDone', won) : say('receipts.goalStroke', { ...won, stroke: numbered('stroke', stroke) });
  }
  const write = /^page:(\d{1,4}):(\d)$/.exec(arg);
  if (write) {
    const mark = +write[1],
      verse = +write[2],
      last = marksOf(h);
    requireRule(mark >= 1 && mark <= last, last ? 'refusals.markNotYet' : 'refusals.marksLater');
    requireRule(!b.pages.some((p) => p.mark === mark), 'refusals.markWritten');
    requireRule(verse < openVerses(b), 'refusals.verseClosed');
    const lowest = lowestPage(b);
    requireRule(mark > lowest, 'refusals.bookFull');
    b.pages = b.pages.filter((p) => p.mark !== lowest);
    b.pages.push({ ...snapshot(h), mark, verse, at: now });
    b.pages.sort((x, y) => y.mark - x.mark);
    return say('receipts.pageWritten', { n: mark });
  }
  const note = /^trial:(\d)$/.exec(arg);
  if (note) {
    const verse = +note[1],
      state = trialState(h);
    requireRule(state, h.xp < trial.from ? say('refusals.needXp', { xp: trial.from }) : 'refusals.stretchWritten');
    requireRule(state.fresh, 'refusals.setSeen');
    requireRule(state.ready, say('refusals.huntMore', { n: trial.kills - state.done }));
    requireRule(verse < openVerses(b), 'refusals.verseClosed');
    b.trials = [{ ...snapshot(h), mark: state.step, verse, at: now }, ...(b.trials ?? [])].slice(0, pageLimit);
    delete b.tried;
    return say('receipts.stretchWritten', { n: state.step });
  }
  const use = /^wear:(road:)?(\d{1,4})$/.exec(arg);
  if (use) {
    forge();
    const leaf = (use[1] ? (b.trials ?? []) : b.pages).find((p) => p.mark === +use[2]);
    requireRule(leaf, 'refusals.noPage');
    wear(h, leaf);
    return say(use[1] ? 'receipts.stretchWorn' : 'receipts.pageWorn', { n: leaf.mark });
  }
  requireRule(false, 'refusals.unknown');
}
