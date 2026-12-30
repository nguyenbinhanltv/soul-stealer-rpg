/** Nhật Luyện, the trial of the day, above its board: what it is played with, and the way into it. */
import { carriesBlades } from '../../engine/calling';
import { flags } from '../../flags';
import { ARMS, BIOME_NAMES, OMENS } from '../../game/config';
import { dailyTerms } from '../../game/daily';
import { useT } from '../../i18n/useT';
import { glossOf } from '../format';
import { useHud, type GameCommands } from '../store';
import { Button } from './Button';
import { Outdated } from './Outdated';

/** `free` says whether nothing would end with it. */
export function DailyTrial({ game, free = true }: { game: GameCommands; free?: boolean }) {
  const t = useT('tower');
  const daily = useHud((s) => s.daily);
  const outdated = useHud((s) => s.outdated);
  const calling = useHud((s) => s.calling);
  if (outdated) return <Outdated className="daily" />;
  if (!daily) return null;
  const { arms, biome, omen } = dailyTerms(daily.seed);
  const terms = [
    [t('glossary.season'), BIOME_NAMES[biome].name, t(`glossary.${biome}`)],
    [t('board.omen'), OMENS[omen].name, t(`fight.${omen}`)],
    ...(carriesBlades(calling) ? [[t('board.arms'), ARMS[arms].name, t(`arms.${arms}Meaning`)] as const] : []),
  ] as const;
  return (
    <section className="daily" aria-label={t('board.trialName')}>
      <p className="daily__about">{t('board.trial')}</p>
      <dl className="daily__terms">
        {terms.map(([label, name, meaning]) => (
          <div key={label}>
            <dt className="menu__label">{label}</dt>
            <dd>
              <span className="display" lang="vi">
                {name}
              </span>{' '}
              <span className="daily__meaning display-italic">{glossOf(name, meaning)}</span>
            </dd>
          </div>
        ))}
      </dl>
      {free && flags.tower_classes && <p className="daily__about">{t('board.trialAs', { name: t(`glossary.${calling}`) })}</p>}
      {free && <Button onClick={() => game.startDaily()}>{t('board.take')}</Button>}
    </section>
  );
}
