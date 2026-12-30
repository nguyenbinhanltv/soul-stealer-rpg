/** A stage of the ten realms in words, for every place that says how far somebody has come. */
import type { Say } from '../../i18n';
import type { Calling } from '../../world/callings';
import type { Stage } from './doors';

const REALMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const STAGES = [1, 2, 3] as const;
export const LAST_REALM = REALMS.length - 1;

/** The realms are the same for all, but those who cultivate qi have names of their own for them. Without a class, where
 * the server offers no choice of one, everybody walks the martial way. */
export const realmOf = (t: Say, rank: number, calling?: Calling) => t(`glossary.${calling && calling !== 'fist' ? 'inner' : 'martial'}${REALMS[rank]}`);
export const realmName = (t: Say, { rank, phase, waiting, final }: Stage, calling?: Calling) => {
  const realm = realmOf(t, rank, calling);
  if (final) return realm;
  return t('lobby.stageOf', { realm, stage: t(waiting ? 'lobby.complete' : `lobby.stage${STAGES[phase]}`) });
};

/** What comes after the stage he is at, and what it takes. The last realm has none, and there he gathers marks. */
export function nextOf(t: Say, at: Stage, calling?: Calling): [name: string, takes: string] {
  const { rank, phase, waiting, final, remaining } = at;
  if (waiting) return [t('glossary.breakthrough'), t('lobby.atDoor')];
  const further = phase < 2 ? { rank, phase: phase + 1 } : { rank: rank + 1, phase: 0 };
  const name = final ? t('lobby.merit') : realmName(t, { ...at, ...further, final: further.rank === LAST_REALM }, calling);
  return [name, t('lobby.untilNext', { left: remaining })];
}
