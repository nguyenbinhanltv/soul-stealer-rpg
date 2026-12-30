/** A stage of the ten realms in words, for every place that says how far somebody has come. */
import type { Say } from '../../i18n';
import type { Stage } from './doors';

const REALMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const STAGES = [1, 2, 3] as const;
export const LAST_REALM = REALMS.length - 1;

/** The way of the body and the way of the breath climb the same ten steps under names of their own. */
export const realmName = (t: Say, { rank, phase, waiting, final, calling }: Stage) => {
  const realm = t(`glossary.${calling === 'fist' ? 'martial' : 'inner'}${REALMS[rank]}`);
  if (final) return realm;
  return t('lobby.stageOf', { realm, stage: t(waiting ? 'lobby.complete' : `lobby.stage${STAGES[phase]}`) });
};
