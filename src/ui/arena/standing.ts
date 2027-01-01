/** Where somebody stands in the arena in words, for its own page and for the profile. */
import type { Say } from '../../i18n';
import type { ModeId } from '../../modes';
import { ahead, early, honour, placed, rating, titleAt, titlesOf, type Ladder, type Standing, type Title } from '../../world/ranks';
import { isWatch, type Watch } from '../../world/terms';
import { seasonName } from '../parts/Season';

/** A title of the arena or of the Tower. */
export const titled = (t: Say, title: Title | Watch): string => (isWatch(title) ? t(`seasons.${title}`) : t(`ranked.${title}`));

/** What he is called and how far the next title is. `ratio`: how much of that way is behind him. */
export function standingIn(t: Say, standing: Standing, of: Ladder = 'own') {
  const title = honour(standing, of),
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
  const next = ahead(standing.rating, of),
    from = titlesOf[of].find(({ id }) => id === titleAt(standing.rating, of))!.from;
  return {
    title,
    name: held!,
    next: next ? t('ranked.ahead', { n: next.points, title: t(`ranked.${next.id}`) }) : t('ranked.top'),
    ratio: next ? (standing.rating - from) / (standing.rating + next.points - from) : 1,
  };
}

/** What the points belong to, and how long they last. Nothing between two terms. */
export function termIn(t: Say, mode: ModeId, { term, ends, called }: Pick<Standing, 'term' | 'ends' | 'called'>, now: number): string | undefined {
  if (term === 0) return t('ranked.trial', { first: rating.first });
  if (!term || !ends) return;
  const season = seasonName(t, mode, { number: term, name: called });
  return ends > now ? t('ranked.season', { season, date: new Date(ends) }) : t('ranked.over', { season });
}
