/** Where somebody stands in the arena in words, for its own page and for the profile. */
import type { Say } from '../../i18n';
import { ahead, early, honour, placed, rating, titleAt, titles, type Standing } from '../../world/ranks';

/** What he is called and how far the next title is. `ratio`: how much of that way is behind him. */
export function standingIn(t: Say, standing: Standing) {
  const title = honour(standing),
    held = title && t(`ranked.${title}`);
  if (!placed(standing)) {
    const left = early.matches - standing.played;
    return {
      title,
      name: held ? t('ranked.former', { title: held }) : t('ranked.untitled'),
      next: t('ranked.early', { n: left, all: early.matches }),
      ratio: standing.played / early.matches,
    };
  }
  const next = ahead(standing.rating),
    from = titles.find(({ id }) => id === titleAt(standing.rating))!.from;
  return {
    title,
    name: held!,
    next: next ? t('ranked.ahead', { n: next.points, title: t(`ranked.${next.id}`) }) : t('ranked.top'),
    ratio: next ? (standing.rating - from) / (standing.rating + next.points - from) : 1,
  };
}

/** What the points belong to, and how long they last. Nothing between two terms. */
export function termIn(t: Say, { term, ends }: Pick<Standing, 'term' | 'ends'>, now: number): string | undefined {
  if (term === 0) return t('ranked.trial', { first: rating.first });
  if (!term || !ends) return;
  return ends > now ? t('ranked.season', { n: term, date: new Date(ends) }) : t('ranked.over', { n: term });
}
