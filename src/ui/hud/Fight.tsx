/** What stands over a fight, in the places that every mode has for it. Behind the switch `hub`. */
import { useT } from '../../i18n/useT';
import type { GameCommands } from '../store';
import type { TouchInput } from '../touch/TouchControls';
import { Fan } from './Arsenal';
import { Floor } from './Floor';
import { Call, Keys } from './Keys';
import { Lord } from './Lord';
import { Self } from './Self';
import { useLook } from './Skills';
import { Strip, useNews } from './Strip';

interface FightProps {
  game: GameCommands & { readonly input: TouchInput };
  /** False while a menu covers it. */
  active: boolean;
  touch: boolean;
}

export function Fight({ game, active, touch }: FightProps) {
  const t = useT('tower');
  const news = useNews(active);
  const look = useLook();
  return (
    <div className="hud__fight">
      <Lord>{news && <Strip key={news.id} banner={news} />}</Lord>
      <Floor game={game} />
      <Self game={game} touch={touch} />
      {!look && (
        <section className="tower-fan" aria-label={t('fight.blades')}>
          {/* Whoever has a mouse presses it as well. */}
          <Fan game={game} touch />
        </section>
      )}
      {!touch && <Keys input={game.input} />}
      {!look && <Call game={game} />}
    </div>
  );
}
