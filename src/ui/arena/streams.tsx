/** The two ladders of the arena as a page shows them: with equal numbers, for which an account is enough, and with the fighter
 * that somebody has raised in the Open World. The lobby shows them too, so nothing here may need the rules of that. */
import type { ReactNode } from 'react';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import type { Ladder } from '../../world/ranks';
import type { ArenaView } from '../../world/versus';
import { Choice } from '../parts/Choice';
import { recall, remember } from '../remember';

/** Whoever is new finds the one for everybody first. */
export const streams = ['even', 'own'] as const satisfies readonly Ladder[];
export const streamName = (t: Say, of: Ladder) => t(of === 'even' ? 'ranked.balanced' : 'glossary.world');
/** Where somebody stands on one of them, as the arena tells it. */
export const standingOn = (view: Pick<ArenaView, 'standing' | 'fair'> | undefined, of: Ladder) => (of === 'even' ? view?.fair : view?.standing);

/** The one that was taken last, in the lobby or in the arena. */
export const lastStream = () => streams.find((of) => of === recall('stream'));
export const keepStream = (of: Ladder) => remember('stream', of);

/** The ladder whose title is to stand beside the name, of somebody who has one on both. This browser keeps it. */
export const pickedTitle = () => streams.find((of) => of === recall('title'));
export const pickTitle = (of: Ladder) => remember('title', of);

type Props = { mode: ModeId; value: Ladder; onChange: (of: Ladder) => void; beside?: (of: Ladder) => ReactNode };
export function StreamChoice({ mode, value, onChange, beside }: Props) {
  const t = useT(mode);
  const content = (of: Ladder) => {
    const more = beside?.(of);
    return more ? (
      <span className="stream">
        {streamName(t, of)} <small>{more}</small>
      </span>
    ) : (
      streamName(t, of)
    );
  };
  return (
    <Choice<Ladder>
      label={t('ranked.ladder')}
      className="choice--words"
      options={streams.map((of) => ({ value: of, name: streamName(t, of), content: content(of) }))}
      value={value}
      onChange={onChange}
    />
  );
}
