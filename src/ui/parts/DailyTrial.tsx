/** Nhật Luyện, the trial of the day, above its board: what it is played with, and the way into it. */
import { BIOME_NAMES, ARMS, DAILY, OMENS } from '../../game/config';
import { dailyTerms } from '../../game/daily';
import { useHud, type GameCommands } from '../store';
import { Button } from './Button';
import { Outdated } from './Outdated';

export function DailyTrial({ game }: { game: GameCommands }) {
  const daily = useHud((s) => s.daily);
  const outdated = useHud((s) => s.outdated);
  if (outdated) return <Outdated className="daily" />;
  if (!daily) return null;
  const { arms, biome, omen } = dailyTerms(daily.seed);
  const terms = [
    ['Season', BIOME_NAMES[biome]],
    ['Omen', OMENS[omen]],
    ['Arms', ARMS[arms]],
  ] as const;
  return (
    <section className="daily" aria-label={`${DAILY.name}, ${DAILY.meaning.toLowerCase()}`}>
      <p className="daily__about">{DAILY.rule}</p>
      <dl className="daily__terms">
        {terms.map(([label, { name, meaning }]) => (
          <div key={label}>
            <dt className="menu__label">{label}</dt>
            <dd>
              <span className="display" lang="vi">
                {name}
              </span>{' '}
              <span className="daily__meaning display-italic">{meaning}</span>
            </dd>
          </div>
        ))}
      </dl>
      <Button onClick={() => game.startDaily()}>Take the trial</Button>
    </section>
  );
}
