import { paths, trained } from './arts';
import { animals, grade } from './animals';
import { chapterTitle, familyMarks } from './agenda';
import { families, type Hero } from './build';
import { callings } from './callings';
import { heritage } from './heritage';
import { merits } from './merits';
import { doors, fought, profile } from './progression';
import { numbered, say, thing, type Said } from './say';
import { carved, chapterOf, journal, repeats } from './story';
import { decorations, type Decor } from './workshop';

/** Everything lasting this fighter has done, by a key that grows with it. */
function deeds(h: Hero) {
  const out = new Map<string, [number, Said]>();
  const note = (key: string, rank: number, name: Said) => {
    if (rank > 0) out.set(key, [rank, name]);
  };
  const j = h.journey;
  for (const id of h.owned) note('own ' + id, 1, thing(id));
  for (const f of families) note('test ' + f, +h.quests.includes('test-' + f), say('plan.didLesson', { family: thing(f) }));
  // Each calling has a mastery of its own. Taking up another one brings out what was learnt long ago.
  const worn = h.worn ?? 'sword';
  for (const calling of callings) {
    const mastery = calling === worn ? h.mastery : h.shelves?.[calling]?.mastery;
    for (const f of families) {
      const n = mastery ? familyMarks.filter((m) => mastery[f] >= m).length : 0;
      // In the words of the class it belongs to, whoever looks.
      const family = say(`things.${f}_${calling}` as 'things.slash');
      note('mastery ' + calling + f, n, say('plan.didMastery', { family, n: familyMarks[n - 1] }));
    }
  }
  if (!j?.active) return out;
  for (const door of doors) {
    door.hints.forEach((_, i) => {
      const at = { door: thing(door.id), form: i + 1 };
      note('form ' + door.id + i, +!!j.book.trials[door.id].steps[i], say('plan.didForm', at));
      note('field ' + door.id + i, +fought(j.book, door.id, i), say('plan.didFormOutside', at));
    });
    note('door ' + door.id, +!!j.book.trials[door.id].at, say('plan.didDoor', { door: thing(door.id) }));
  }
  journal.forEach((chapter, i) => {
    note('chapter ' + i, +(i < chapterOf(j.story)), chapterTitle(i));
    note('side ' + i, +j.story.side.includes(i), chapter.side.said);
  });
  for (let i = 0; i < repeats; i++) {
    const n = carved(j.story, i);
    note('carving ' + i, n, say('plan.didCarving', { job: say(`story.job${i}` as 'story.job0'), stroke: n }));
  }
  for (const it of j.bench?.items ?? []) note('item ' + it.id, it.level, say('plan.gearAt', { gear: thing(it.model), level: it.level }));
  j.bench?.grades.forEach((n, i) => note('job ' + i, n, say('plan.didGrade', { what: numbered('trade', i), grade: n + 1 })));
  for (const k of Object.keys(decorations) as Decor[])
    note('decor ' + k, +(j.bench?.decor?.[k] !== undefined), say('plan.decorate', { good: thing(k) }));
  for (const it of j.bench?.items ?? [])
    note('pure ' + it.id, +!!j.bench!.pure?.includes(it.id), say('plan.didPure', { gear: thing(it.model) }));
  for (const a of paths) if (j.arts) note('art ' + a, +trained(j.arts, a), say('plan.didArt', { art: thing(a) }));
  for (const a of [...paths, 'none'] as const) {
    const along = a === 'none' ? say('plan.lamp') : say('plan.lampWith', { art: thing(a) });
    note('lantern ' + a, +!!j.arts?.lanterns?.[a]?.home, along);
  }
  const herd = animals(h);
  for (const k of herd?.owned ?? []) {
    const n = grade(herd!, k);
    note('animal ' + k, 1 + n, n ? say('plan.didGrade', { what: thing(k), grade: n }) : thing(k));
  }
  const book = merits(h);
  book?.won.forEach((n, i) => note('dare ' + i, n, numbered('dare', i)));
  book?.goals.forEach((g, i) => note('goal ' + i, +!!g.done, thing(g.path)));
  for (const i of heritage(h)?.keeps ?? []) note('keep ' + i, 1, say('plan.didKeepsake', { memory: numbered('memory', i) }));
  note('marks', profile(h)?.marks ?? 0, say('plan.mark', { mark: profile(h)?.marks ?? 0 }));
  return out;
}
/** What was finished between two looks at the same fighter, for the end of a trip. */
export function finished(before: Hero, now: Hero): Said[] {
  const old = deeds(before);
  return [...deeds(now)].filter(([key, [rank]]) => rank > (old.get(key)?.[0] ?? 0)).map(([, [, name]]) => name);
}
