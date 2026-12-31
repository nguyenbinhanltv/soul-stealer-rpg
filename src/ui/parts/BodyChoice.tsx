/** Whether somebody is a man or a woman. It is only seen, so it stands beside the calling and says nothing of strength. */
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { bodies, type BodyId } from '../../world/bodies';
import { Choice } from './Choice';

export function BodyChoice({ t, value, onChange }: { t: Say; value: BodyId; onChange(body: BodyId): void }) {
  if (!flags.figures) return null;
  const options = bodies.map((id) => ({ value: id, name: t(`glossary.${id}`), content: t(`glossary.${id}`) }));
  return <Choice label={t('glossary.figure')} className="choice--words choice--bodies" options={options} value={value} onChange={onChange} />;
}
