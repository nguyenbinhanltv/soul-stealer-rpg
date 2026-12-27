import { canSpread, current, families, familyName, recipes, type Hero } from './build';
import { drills as artDrills, schools, tier, titles, trained, paths as artPaths } from './arts';
import { animals, grade, levels, stable, ticksFor, hint } from './animals';
import { heritage, bells, lampFrom, lampLimit, lampPrice } from './heritage';
import { enabled } from './journey';
import { dares, focusTask, goalState, marksOf, merits, paths } from './merits';
import { marketLock } from './market';
import { doors, profile, xpText } from './progression';
import { nextRecipe } from './route';
import { allowed, expeditions, ticketFor, type Dungeon } from './runs';
import type { Area } from './build';
import { journal, storyGoal, storyPin } from './story';
import { forms, school } from './teaching';
import { canWork, deposits, gearNames, jobGrades, jobs, slotOf, stock, techniques, total, upgrade } from './workshop';

export type Chapter =
  | 'realm'
  | 'story'
  | 'workshop'
  | 'professions'
  | 'arts'
  | 'stable'
  | 'runs'
  | 'memories'
  | 'teaching'
  | 'merits'
  | 'market';
/** One thing to do next. `kind` keeps two suggestions from the same layer out of one short trip. */
export type Step = {
  kind: string;
  title: string;
  detail: string;
  minutes: number;
  page?: Chapter | 'forge';
  pin?: string;
  area?: Area;
};
// The two measured solo routes in playtest.md, rounded down. Only used to turn a distance into minutes.
export const pace = { xp: 15, ash: 3.5 };
const hunting = (xp: number, ash = 0) => Math.max(1, Math.ceil(Math.max(xp / pace.xp, ash / pace.ash)));

/** Everything a swordsman can do now, best first. Reads the hero only, so the panel, the HUD and the tests agree. */
export function agenda(h: Hero, now: number): Step[] {
  const j = h.journey,
    rank = profile(h);
  if (!j?.active || !rank) return [];
  const out: Step[] = [];
  const add = (step: Step) => out.push(step);
  const b = j.bench,
    book = merits(h);

  // Finished work that only waits for a visit.
  if (rank.waiting) {
    const gate = rank.door,
      steps = j.book.trials[gate.id].steps.length;
    if (steps === gate.hints.length)
      add({
        kind: 'realm',
        title: 'Phá cảnh',
        detail: gate.name + ' · Đã đủ tu vi và bài',
        minutes: 2,
        page: 'realm',
        pin: 'shrine',
      });
    else
      add({
        kind: 'realm',
        title: 'Qua ải ' + gate.name,
        detail: 'Còn ' + (gate.hints.length - steps) + ' thế · Tập từng bước tại hình nhân',
        minutes: 5,
        page: 'realm',
        pin: 'dummy',
      });
  }
  const goal = goalState(h);
  if (goal?.ready)
    add({
      kind: 'goal',
      title: 'Nhận lời đề',
      detail: 'Mục tiêu ' + (goal.index + 1) + '/6 đã đủ công',
      minutes: 1,
      page: 'merits',
    });
  const marks = marksOf(h);
  if (book && marks > 0 && !book.pages.some((p) => p.mark === marks))
    add({
      kind: 'page',
      title: 'Ghi trang ở dấu ' + marks,
      detail: 'Lưu bộ kiếm đang dùng kèm một lời đề',
      minutes: 1,
      page: 'merits',
    });

  if (!h.rootKnown)
    add(
      h.xp < 40
        ? {
            kind: 'recipe',
            title: 'Tích 40 tu vi',
            detail: 'Mở lựa chọn Phản Kiếm hoặc Lướt Kiếm',
            minutes: hunting(40 - h.xp),
            pin: 'camp0',
          }
        : {
            kind: 'recipe',
            title: 'Chọn gốc kiếm',
            detail: 'Phản Kiếm hoặc Lướt Kiếm, đổi lại miễn phí',
            minutes: 2,
            page: 'forge',
            pin: 'forge',
          },
    );
  else {
    const recipe = nextRecipe(h);
    if (recipe) {
      const [xp, ash, name, gives] = recipes[recipe];
      const lack = [h.xp < xp && xpText(xp - h.xp) + ' tu vi', h.ash < ash && ash - h.ash + ' tro'].filter(Boolean);
      const label = recipe === 'sun' ? 'vũ khí' : recipe === 'coal' || recipe === 'pearl' ? 'bùa hộ thân' : name;
      add({
        kind: 'recipe',
        title: 'Rèn ' + label,
        detail: lack.length ? 'Còn ' + lack.join(' và ') : 'Đủ nguyên liệu · ' + gives,
        minutes: lack.length ? hunting(Math.max(0, xp - h.xp), Math.max(0, ash - h.ash)) + 2 : 2,
        page: 'forge',
        pin: lack.length ? undefined : 'forge',
      });
    }
  }

  if (enabled(h, 'story')) {
    const pinned = storyPin(h),
      next = storyGoal(h),
      n = j.story.choices.length;
    // Two chapters wait behind a dungeon. Send the reader to its door, one guardian at a time.
    const hall: Dungeon | undefined = n === 4 && h.quests.includes('warden') ? 'kiln' : n === 5 ? 'palace' : undefined;
    if (next && hall && !h.quests.includes(hall) && enabled(h, 'runs')) {
      const at = ticketFor(h, hall, now)?.step ?? 0,
        bosses = expeditions[hall].bosses;
      add({
        kind: 'story',
        title: journal[n].title,
        detail: expeditions[hall].name + ' · Ải ' + (at + 1) + '/' + bosses.length + ' · ' + bosses[at],
        minutes: 5,
        page: 'runs',
        pin: 'dock',
      });
    } else if (next)
      add({
        kind: 'story',
        title: journal[n].title,
        detail: next.text,
        minutes: 10,
        page: 'story',
        pin: next.id,
        area: next.area,
      });
    const side = j.story.choices.findIndex((_, i) => !j.story.side.includes(i));
    if (side >= 0)
      add({
        kind: 'side',
        title: 'Việc còn dở',
        detail: journal[side].side.text,
        minutes: 5,
        page: 'story',
        pin: journal[side].side.id,
        area: journal[side].side.area,
      });
    if (pinned && pinned !== next && j.story.pinned.startsWith('work'))
      add({
        kind: 'work',
        title: 'Việc đang ghim',
        detail: pinned.text,
        minutes: 5,
        page: 'story',
        pin: pinned.id,
        area: pinned.area,
      });
  }

  if (b && enabled(h, 'gear') && canWork(h)) {
    // The set in use first, then the other two, then the pieces in the chest.
    const order = [h.active, 0, 1, 2].map((i) => b.refs[i]);
    const rank = (it: (typeof b.items)[number]) => {
      const i = order.findIndex((r) => r[slotOf(it.model)]?.id === it.id);
      return i < 0 ? order.length : i;
    };
    const it = b.items
      .filter((it) => it.level < 9 && (it.id === it.model || rank(it) < order.length))
      .sort((x, y) => rank(x) - rank(y) || x.level - y.level)[0];
    if (it) {
      const q = upgrade(h, it);
      const crystals = Math.max(0, q.crystals - (b.issued - b.spent)) * 100,
        xp = Math.max(crystals, q.xp - h.xp, 0),
        ash = Math.max(0, q.ash - h.ash) + Math.max(0, q.blanks - total(b, 'blank')) * 15;
      add({
        kind: 'forge',
        title: gearNames[it.model] + ' +' + q.n,
        detail: q.missing.length ? q.missing.join(' · ') : 'Đủ tro, tinh thạch và phôi',
        minutes: q.missing.length ? hunting(xp, ash) + 2 : 2,
        page: 'workshop',
        pin: q.missing.length ? undefined : 'forge',
      });
    }
  }
  const finished = !!b && b.items.length > 0 && b.items.every((it) => it.level === 9 || it.id !== it.model);
  if (finished && h.owned.includes('form')) {
    // Both pieces are done. The other way to fight wants its own pair, and ash keeps coming.
    const other = (['mist', 'pearl', 'sun', 'coal'] as const).find((k) => !h.owned.includes(k));
    if (other)
      add({
        kind: 'forge',
        title: 'Rèn ' + gearNames[other],
        detail:
          h.ash >= recipes[other][1]
            ? 'Mở món cho bộ thứ hai · ' + recipes[other][1] + ' tro'
            : 'Còn ' + (recipes[other][1] - h.ash) + ' tro',
        minutes: 2,
        page: 'forge',
        pin: 'forge',
      });
    const lamps = heritage(h)?.lamps ?? 0;
    if (enabled(h, 'home') && heritage(h) && h.xp >= lampFrom && lamps < lampLimit && h.ash >= lampPrice(lamps))
      add({
        kind: 'home',
        title: 'Thả đèn trên nước',
        detail: lamps + '/' + lampLimit + ' đèn · ' + xpText(lampPrice(lamps)) + ' tro',
        minutes: 2,
        page: 'memories',
        pin: 'dock',
      });
  }
  if (b && enabled(h, 'jobs') && canWork(h)) {
    const k = b.pin ?? b.grades.indexOf(Math.min(...b.grades)),
      g = b.grades[k] + 1;
    if (g <= 3) {
      const proof = techniques[k * 4 + g - 1].id,
        left = Math.max(0, jobGrades[g] - b.skill[k]);
      const ready = !left && total(b, proof) > 0;
      const node = deposits.findIndex((d, i) => d.area === 'shore' && (k === 2 || d.job === k) && !((b.due[i] ?? 0) > now));
      add({
        kind: 'job',
        title: jobs[k] + ' · Bậc ' + g,
        detail: ready
          ? 'Đủ công · Học ' + stock[techniques[k * 4 + g].id]
          : left
            ? 'Còn ' + left + ' công nghề'
            : 'Cần một ' + stock[proof],
        minutes: ready ? 2 : 10,
        page: 'professions',
        pin: ready ? 'forge' : node >= 0 ? deposits[node].id : undefined,
      });
    }
  }

  const arts = j.arts;
  if (arts && enabled(h, 'arts') && tier(h) >= 4) {
    const a = artPaths.find((p) => !trained(arts, p));
    if (a)
      add({
        kind: 'art',
        title: 'Học ' + schools[a],
        detail: titles[a] + ' · ' + arts.lessons[a] + '/' + artDrills[a].length + ' bài',
        minutes: 4,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 8 && arts.alternate.length < artPaths.length)
      add({
        kind: 'art',
        title: 'Biến thể sở trường',
        detail: arts.alternate.length + '/3 đã mở',
        minutes: 4,
        page: 'arts',
        pin: 'dummy',
      });
  }
  const forms_ = school(h);
  if (forms_ && h.owned.includes('link')) {
    const i = forms_.best.findIndex((t) => !t);
    if (i >= 0)
      add({
        kind: 'dojo',
        title: 'Tự giải ' + forms[i],
        detail: 'Bộ mượn tại hình nhân · Không tốn đồ',
        minutes: 4,
        page: 'teaching',
        pin: 'dummy',
      });
  }

  if (enabled(h, 'runs')) {
    const kind = (['palace', 'kiln'] as Dungeon[]).find((k) => !allowed(h, k) && !h.quests.includes(k));
    const saved = (['kiln', 'palace'] as Dungeon[]).find((k) => ticketFor(h, k, now));
    const pick = saved ?? kind;
    // The chapter above already leads there.
    if (pick && !out.some((s) => s.kind === 'story' && s.page === 'runs')) {
      const step = ticketFor(h, pick, now)?.step ?? 0;
      add({
        kind: 'run',
        title: expeditions[pick].name,
        detail: (saved ? 'Tiếp từ ải ' : 'Ải ') + (step + 1) + ' · ' + expeditions[pick].bosses[step] + ' · Lưu sau từng ải',
        minutes: 5,
        page: 'runs',
        pin: 'dock',
      });
    }
  }
  const pets = animals(h);
  if (pets) {
    const want = (['fox', 'horse', 'bird', 'deer'] as const).find(
      (k) => !pets.owned.includes(k) && j.story.choices.length >= { fox: 2, horse: 3, bird: 4, deer: 4 }[k],
    );
    const active = pets.pet ?? pets.mount;
    if (want) add({ kind: 'pet', title: stable[want], detail: hint[want], minutes: 8, page: 'stable' });
    else if (active && grade(pets, active) < 3)
      add({
        kind: 'pet',
        title: 'Đồng hành ' + stable[active],
        detail: ticksFor(pets, active) + '/' + levels(active)[grade(pets, active)] + ' công',
        minutes: 10,
        page: 'stable',
      });
  }
  const memories = heritage(h);
  if (memories && j.story.choices.length) {
    const i = [0, 1, 2, 3].find(
      (k) => !memories.keeps.includes(k) && (k < 1 || h.quests.includes(['', 'lake', 'warden', 'kiln'][k])),
    );
    if (i !== undefined)
      add({ kind: 'memory', title: bells[i], detail: 'Kỷ vật còn thiếu · Xem điều kiện', minutes: 10, page: 'memories' });
  }

  const focus = focusTask(h);
  if (focus)
    add({
      kind: 'mastery',
      title: 'Bài họ kiếm đã ghim',
      detail: focus[1],
      minutes: 10,
      page: 'merits',
      pin: focus[0] || undefined,
    });
  else {
    const f =
      current(h).pair.find((k) => h.mastery[k] >= 48 && !h.quests.includes('test-' + k)) ??
      families.find((k) => h.mastery[k] >= 960 && !h.quests.includes('master-' + k));
    if (f)
      add({
        kind: 'mastery',
        title: 'Thử ' + familyName[f],
        detail: 'Đủ thông thạo cho bài tại hình nhân',
        minutes: 3,
        pin: 'dummy',
      });
    else if (!canSpread(h) && h.rootKnown) {
      const best = [...current(h).pair].sort((x, y) => h.mastery[y] - h.mastery[x])[0];
      add({
        kind: 'mastery',
        title: 'Luyện ' + familyName[best],
        detail: h.mastery[best] + '/240 · Mở chia mục tiêu',
        minutes: 15,
      });
    }
  }
  if (goal?.current && !goal.ready)
    add({
      kind: 'goal',
      title: paths[goal.current.path][0],
      detail: goal.done + '/' + goal.need + ' ' + paths[goal.current.path][2],
      minutes: 10,
      page: 'merits',
    });
  else if (goal?.open)
    add({
      kind: 'goal',
      title: 'Chọn mục tiêu ' + (goal.index + 1) + '/6',
      detail: 'Săn, nghề hoặc việc bến · Làm một mình được',
      minutes: 1,
      page: 'merits',
    });
  if (book?.dare)
    add({
      kind: 'dare',
      title: dares[book.dare.kind][0],
      detail: book.dare.count + '/' + dares[book.dare.kind][1] + ' · Thử thách đang nhận',
      minutes: 10,
      page: 'merits',
    });

  const locked = marketLock(h, 0, now);
  if (!locked && j.wallet?.job)
    add({
      kind: 'order',
      title: 'Đơn thợ đang nhận',
      detail: j.wallet.job.nodes.length + '/3 nguyên liệu',
      minutes: 8,
      page: 'market',
    });

  // A door ahead can be practised long before its tu vi has been gathered.
  const ahead = doors[j.book.passed];
  if (!rank.waiting && ahead && h.xp >= ahead.xp * 0.75 && j.book.trials[ahead.id].steps.length < ahead.hints.length)
    add({
      kind: 'realm',
      title: 'Tập trước ' + ahead.name,
      detail: 'Mở ở ' + xpText(ahead.xp) + ' tu vi · Bài đã qua được giữ',
      minutes: 5,
      page: 'realm',
      pin: 'dummy',
    });
  if (!rank.waiting)
    add({
      kind: 'hunt',
      title: rank.final
        ? 'Dấu ' + (rank.marks + 1)
        : 'Tới ' + (rank.next.includes('kỳ') ? rank.name + ' · ' + rank.next : rank.next),
      detail: 'Còn ' + xpText(rank.remaining) + ' tu vi · Săn hoặc giữ cổng',
      minutes: hunting(rank.remaining),
    });
  else add({ kind: 'hunt', title: 'Tích thêm tu vi', detail: 'Đã giữ ' + xpText(rank.held) + ' cho cảnh sau', minutes: 10 });
  return out;
}

/** Fill one sitting: what is ready, then one piece from each layer. A long hunt closes the list, marked as part of the way. */
export function sitting(h: Hero, minutes: number, now: number) {
  const all = agenda(h, now),
    chosen: Step[] = [],
    used = new Set<string>();
  let left = minutes;
  const take = (s: Step) => {
    if (chosen.length >= 5 || used.has(s.kind) || s.minutes > left) return false;
    chosen.push(s);
    used.add(s.kind);
    left -= s.minutes;
    return true;
  };
  for (const s of all) if (s.kind !== 'hunt' && s.minutes <= 2) take(s);
  // The road first. Everything beside it takes turns by the day, or a short sitting would always end before the last layers.
  // They also leave half of the sitting for the hunt itself.
  const main = ['realm', 'recipe', 'story'],
    beside = all.filter((s) => s.kind !== 'hunt' && !main.includes(s.kind)),
    turn = beside.length ? Math.floor(now / 86400000) % beside.length : 0;
  for (const s of all) if (main.includes(s.kind)) take(s);
  // Work that adds up can be cut to size. A lesson cannot.
  const divisible = ['goal', 'job', 'pet', 'memory', 'mastery', 'dare', 'order', 'work', 'forge'];
  let spare = Math.max(5, minutes / 2);
  for (const s of [...beside.slice(turn), ...beside.slice(0, turn)]) {
    const part =
      divisible.includes(s.kind) && spare >= 5 ? { ...s, minutes: Math.min(s.minutes, spare, Math.max(5, left)) } : s;
    if (part.minutes <= spare && take(part)) spare -= part.minutes;
  }
  const road = all.find((s) => s.kind === 'hunt');
  if (road && left >= 5)
    chosen.push(
      road.minutes <= left
        ? road
        : {
            ...road,
            minutes: left,
            detail: 'Tích khoảng ' + xpText(Math.round(left * pace.xp)) + ' tu vi · ' + road.detail,
          },
    );
  return chosen;
}
