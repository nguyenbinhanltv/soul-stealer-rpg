/** How much a blessing gives, a line for each thing it changes. */
import type { Unit, What, Worth } from '../../engine/worth';
import type { Say } from '../../i18n';
import { countIn, pointed } from '../format';
import { useVoice } from '../voice';

const LINES = {
  dash: 'gifts.worthDash',
  dashRests: 'gifts.worthRests',
  leaps: 'gifts.worthLeaps',
  crit: 'gifts.worthCrit',
  lesser: 'gifts.worthLesser',
  blades: 'gifts.worthBlades',
  bladesRest: 'gifts.worthRests',
  lasts: 'gifts.worthLasts',
  returns: 'gifts.worthRests',
  rises: 'gifts.worthRises',
  fades: 'gifts.worthFades',
  soul: 'gifts.worthSoul',
  health: 'gifts.worthHealth',
  bears: 'gifts.worthBears',
  answers: 'gifts.worthAnswers',
  rumbles: 'gifts.worthRests',
  pull: 'gifts.worthPull',
  inside: 'gifts.worthInside',
} as const satisfies Record<What, string>;

/** Under one, a tenth is too much to leave out. */
const written = (t: Say, unit: Unit, much: number): string =>
  unit === 'decimal' ? pointed(t, String(Number(much.toFixed(much < 1 ? 2 : 1)))) : countIn(t, unit === 'percent' ? much * 100 : much);

/** `Critical 12 → 18%`. */
export function amountIn(t: Say, { what, unit, was, will }: Worth): string {
  const to = written(t, unit, will);
  return t(LINES[what], { much: was === null ? to : t('gifts.worthTo', { from: written(t, unit, was), to }) });
}

export function Amounts({ worth, className }: { worth: readonly Worth[]; className: string }) {
  const t = useVoice();
  return (
    <ol className={`amounts ${className}`}>
      {worth.map((one) => (
        <li key={one.what}>{amountIn(t, one)}</li>
      ))}
    </ol>
  );
}
