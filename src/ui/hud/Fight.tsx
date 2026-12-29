/** What stands over a fight, in the places that every mode has for it. Behind the switch `hub`. */
import { useT } from '../../i18n/useT';
import type { GameCommands } from '../store';
import type { TouchInput } from '../touch/TouchControls';
import { Fan } from './Arsenal';
import { Floor } from './Floor';
import { Call, Keys } from './Keys';
import { Lord } from './Lord';
import { Self } from './Self';
import { Strip, useNews } from './Strip';

export function Fight({ game, touch }: { game: GameCommands & { readonly input: TouchInput }; touch: boolean }) {
  const t = useT('tower');
  const news = useNews();
  return (
    <div className="hud__fight">
      <Lord>{news && <Strip key={news.id} banner={news} />}</Lord>
      <Floor game={game} />
      <Self game={game} touch={touch} />
      <section className="tower-fan" aria-label={t('fight.blades')}>
        {/* Whoever has a mouse presses it as well. */}
        <Fan game={game} touch />
      </section>
      {!touch && <Keys input={game.input} />}
      <Call game={game} />
    </div>
  );
}
