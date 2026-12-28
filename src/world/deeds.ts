import { paths, titles, trained } from './arts';
import { animals, grade, stable } from './animals';
import { familyMarks } from './agenda';
import { families, familyName, recipes, type Hero } from './build';
import { callings } from './callings';
import { heritage, memories } from './heritage';
import { dares, merits, paths as roads } from './merits';
import { doors, fought, profile } from './progression';
import { carved, chapterOf, journal, repeat } from './story';
import { voice, voiceOf } from './voice';
import { decorations, gearNames, jobs, stock, type Decor } from './workshop';

/** Everything lasting this fighter has done, by a key that grows with it, and in his own words. */
function deeds(h: Hero) {
  const out = new Map<string, [number, string]>();
  const v = voiceOf(h);
  const note = (key: string, rank: number, name: string, say = v) => {
    if (rank > 0) out.set(key, [rank, say(name)]);
  };
  const j = h.journey;
  for (const id of h.owned) note('own ' + id, 1, recipes[id][2]);
  for (const f of families) note('test ' + f, +h.quests.includes('test-' + f), 'Bài luyện ' + familyName[f]);
  // Each calling has a mastery of its own. Taking up another one brings out what was learnt long ago.
  const worn = h.worn ?? 'sword';
  for (const calling of callings) {
    const mastery = calling === worn ? h.mastery : h.shelves?.[calling]?.mastery;
    for (const f of families) {
      const n = mastery ? familyMarks.filter((m) => mastery[f] >= m).length : 0;
      note('mastery ' + calling + f, n, familyName[f] + ' ' + familyMarks[n - 1] + ' điểm', voice(calling));
    }
  }
  if (!j?.active) return out;
  for (const door of doors) {
    door.hints.forEach((_, i) => {
      const at = door.name + ' · thế ' + (i + 1);
      note('form ' + door.id + i, +!!j.book.trials[door.id].steps[i], at);
      note('field ' + door.id + i, +fought(j.book, door.id, i), at + ' ngoài thực chiến');
    });
    note('door ' + door.id, +!!j.book.trials[door.id].at, 'Phá cảnh ' + door.name);
  }
  journal.forEach((chapter, i) => {
    note('chapter ' + i, +(i < chapterOf(j.story)), chapter.title);
    note('side ' + i, +j.story.side.includes(i), chapter.side.text);
  });
  repeat.forEach((job, i) => note('carving ' + i, carved(j.story, i), job[2] + ' · nét ' + carved(j.story, i)));
  for (const it of j.bench?.items ?? []) note('item ' + it.id, it.level, gearNames[it.model] + ' +' + it.level);
  j.bench?.grades.forEach((n, i) => note('job ' + i, n, jobs[i] + ' bậc ' + (n + 1)));
  for (const k of Object.keys(decorations) as Decor[])
    note('decor ' + k, +(j.bench?.decor?.[k] !== undefined), 'Bày ' + stock[k]);
  for (const it of j.bench?.items ?? [])
    note('pure ' + it.id, +!!j.bench!.pure?.includes(it.id), gearNames[it.model] + ' +9 không trúng đòn');
  for (const a of paths) if (j.arts) note('art ' + a, +trained(j.arts, a), 'Học xong ' + titles[a]);
  for (const a of [...paths, 'none'] as const) {
    const along = a === 'none' ? '' : ' cùng ' + titles[a];
    note('lantern ' + a, +!!j.arts?.lanterns?.[a]?.home, 'Đưa đèn qua trúc' + along);
  }
  const herd = animals(h);
  for (const k of herd?.owned ?? []) {
    const n = grade(herd!, k);
    note('animal ' + k, 1 + n, stable[k] + (n ? ' bậc ' + n : ''));
  }
  const book = merits(h);
  book?.won.forEach((n, i) => note('dare ' + i, n, dares[i][0]));
  book?.goals.forEach((g, i) => note('goal ' + i, +!!g.done, roads[g.path][0]));
  for (const i of heritage(h)?.keeps ?? []) note('keep ' + i, 1, 'Kỷ vật ' + memories[i][0]);
  note('marks', profile(h)?.marks ?? 0, 'Dấu ' + profile(h)?.marks);
  return out;
}
/** What was finished between two looks at the same fighter, for the end of a trip. Nobody has to translate it again. */
export function finished(before: Hero, now: Hero): string[] {
  const old = deeds(before);
  return [...deeds(now)].filter(([key, [rank]]) => rank > (old.get(key)?.[0] ?? 0)).map(([, [, name]]) => name);
}
