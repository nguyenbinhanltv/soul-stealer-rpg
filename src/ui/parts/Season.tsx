/** When the seasons are, in words. There is one calendar for the Tower and the arena (server/terms.ts), so the boards of both
 * and the profile say it with this. */
import { useEffect, useMemo, useState } from 'react';
import { termAfter, termAt, type Calendar, type Term } from '../../../server/terms';
import { languageOf, type Say } from '../../i18n';
import { localeOf } from '../../i18n/phrase';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { dayIn } from '../format';

const [MINUTE, HOUR, DAY] = [60_000, 3600_000, 86400_000];

export const seasonName = (t: Say, mode: ModeId, { number, name }: Pick<Term, 'number' | 'name'>): string => name?.[languageOf(mode)] ?? t('seasons.numbered', { n: number });

function whenIn(t: Say, mode: ModeId, at: number): string {
  const time = new Date(at).toLocaleTimeString(localeOf(languageOf(mode)), { hour: '2-digit', minute: '2-digit' });
  return t('seasons.at', { time, date: dayIn(t, at) });
}
/** Whole days as long as there are two of them, then hours, and minutes at the last. */
function leftIn(t: Say, mode: ModeId, ends: number, now: number): string {
  const left = ends - now, when = whenIn(t, mode, ends);
  if (left >= 2 * DAY) return t('seasons.days', { n: Math.floor(left / DAY), when });
  if (left >= 2 * HOUR) return t('seasons.hours', { n: Math.floor(left / HOUR), when });
  return t('seasons.minutes', { n: Math.ceil(left / MINUTE), when });
}

/** The time by the clock of the server that has said when the seasons are. */
export function useTime(calendar?: Calendar): number {
  const heard = useMemo(() => Date.now(), [calendar]);
  const [, turn] = useState(0);
  useEffect(() => {
    const clock = setInterval(() => turn((n) => n + 1), MINUTE / 3);
    return () => clearInterval(clock);
  }, []);
  return calendar ? calendar.now + Date.now() - heard : heard;
}

/** How long the season lasts whose board is shown, or when the next one begins. `term` is none of them before the first. */
export function SeasonNote({ mode, calendar, term }: { mode: ModeId; calendar: Calendar; term?: number | null }) {
  const t = useT(mode), now = useTime(calendar);
  const { terms, unheard } = calendar;
  const shown = terms.find(({ number }) => number === term), running = termAt(terms, now), next = termAfter(terms, now);
  const lines: string[] = [];
  if (shown && shown === running) lines.push(leftIn(t, mode, shown.ends, now));
  else if (shown) lines.push(t('seasons.ended', { when: whenIn(t, mode, shown.ends) }));
  if (!running) lines.push(next ? t('seasons.next', { season: seasonName(t, mode, next), when: whenIn(t, mode, next.begins) }) : t('seasons.unplanned'));
  if (unheard) lines.push(t('seasons.unheard', { when: whenIn(t, mode, unheard) }));
  return <p className="season-note">{lines.join(' ')}</p>;
}
