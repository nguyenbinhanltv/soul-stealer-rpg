import type { Say } from '../i18n';
import type { Held, Moved } from '../net/account';

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
/** A moment to the minute, for everything about an account that begins or ends at one. */
export const moment = (t: Say, ms: number) => t('account.moment', { time: time.format(ms), day: new Date(ms) });
/** What whoever has an account now has to know while somebody else could still have it back. */
export function settling(t: Say, provider: string, { codes, waiting, until, former }: Held) {
  const end = { until: moment(t, until!) };
  if (!codes && !former) return t('account.settled', end);
  const coded = !!(codes || waiting),
    ways = former
      ? t(coded ? 'account.bothWays' : 'account.formerWay', { provider })
      : t('account.codeWay');
  return t('account.settling', { ...end, ways });
}
/** To somebody who has just signed in where the account was before. */
export const undo = (t: Say, provider: string, { at, until }: { at: number; until: number }) =>
  t('account.undo', { at: moment(t, at), until: moment(t, until), provider });
/** What whoever has lost one can do about it. */
export function moved(t: Say, provider: string, { at: when, until: end, way, ref = '' }: Moved) {
  const at = moment(t, when),
    until = moment(t, end),
    number = ref.toUpperCase();
  switch (way) {
    case 'back':
      return t('account.movedBack', { at });
    case 'former':
      return t('account.movedFormer', { at, until, provider });
    case 'code':
      return t('account.movedCode', { at, until, provider, ref: number });
    case 'operator':
      return t('account.movedOperator', { at, until, ref: number });
  }
}
