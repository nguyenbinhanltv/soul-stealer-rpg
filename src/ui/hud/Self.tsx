/** Lower left, where every mode has it: the way to the pages, his face, his health and the souls to his next blade. */
import type { ReactNode } from 'react';
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import { rankAt, rankIn } from '../format';
import { ActionHint, KeyHint } from '../parts/Button';
import { Heat } from '../parts/Heat';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { Coin, Vital } from '../parts/Vital';
import { portraitOf } from '../portraits';
import { useHud, type GameCommands } from '../store';
import { fighting, useVoice } from '../voice';
import { useBlow, useLook } from './Skills';
import { Force, LOW_HEALTH } from './Vitals';

interface SelfProps {
  game: GameCommands;
  touch: boolean;
}

function Tool({ label, onPress, on, children }: { label: string; onPress(): void; on?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={on} {...tap(onPress)}>
      {children}
    </button>
  );
}

function Tools({ game, touch }: SelfProps) {
  const t = useT('tower');
  const blow = useBlow();
  const pad = useHud((s) => s.pad);
  const auto = useHud((s) => s.autoSlash);
  const menu = (
    <Tool key="menu" label={t('hub.menu')} onPress={() => game.pause()}>
      <KeyHint pad="start">{'Esc'}</KeyHint>
      <Icon name="settings" />
    </Tool>
  );
  const book = (
    <Tool key="book" label={t('hub.arts')} onPress={() => game.enterGroup('arts')}>
      {pad ? <KeyHint pad="select">{null}</KeyHint> : flags.keys && <ActionHint action="book" />}
      <Icon name="book" />
    </Tool>
  );
  // They stand on each other from below on a desk, and in a row from the left beside the stick.
  return (
    <nav className="hub-tools" aria-label={t('fight.tools')}>
      {touch ? [book, menu] : [menu, book]}
      {touch && (
        <Tool label={t('settings.autoSlash')} on={auto} onPress={() => game.toggleAuto()}>
          <Icon name={blow} />
        </Tool>
      )}
    </nav>
  );
}

/** Whether he strikes by himself. On a desk the sign is the switch; under a thumb that stands among the tools. */
function Auto({ game, touch }: SelfProps) {
  const t = useT('tower');
  const blow = useBlow();
  const on = useHud((s) => s.autoSlash);
  const sign = (
    <>
      <i>
        <Icon name={blow} />
      </i>
      <span>{t('settings.autoSlash')}</span>
    </>
  );
  if (touch) return on && sign;
  return (
    <button type="button" className="hub-auto" aria-pressed={on} {...tap(() => game.toggleAuto())}>
      {sign}
      <ActionHint action="toggleAuto" />
    </button>
  );
}

export function Self({ game, touch }: SelfProps) {
  const t = useVoice();
  const look = useLook();
  const face = useHud((s) => portraitOf(fighting(s.hand.calling), s.body));
  const hp = useHud((s) => Math.ceil(s.hp));
  const max = useHud((s) => Math.ceil(s.maxHp));
  const won = useHud((s) => s.mended);
  const mail = useHud((s) => s.mail);
  const gauge = useHud((s) => Math.floor(s.gauge));
  const need = useHud((s) => s.need);
  const index = useHud((s) => s.rank);
  const name = rankAt(t, index);
  const title = [name, rankIn(t, index)].filter(Boolean).join(' · ');
  return (
    <>
      <Tools game={game} touch={touch} />
      <Vital
        label={t('fight.ronin')}
        low={hp < max * LOW_HEALTH}
        coin={
          <>
            <button type="button" className="rank__name" title={title} aria-label={t('hub.character') + ' · ' + title} {...tap(() => game.enterGroup('character'))}>
              <Coin face={face} />
            </button>
            {flags.heat && <Heat />}
          </>
        }
        seals={<Auto game={game} touch={touch} />}
        health={{
          label: t('fight.health'),
          value: hp / max,
          text: mail > 0 ? t('fight.healthMail', { now: hp, most: max, mail }) : t('fight.healthNow', { now: hp, most: max }),
          won,
          shown: hp + ' / ' + max + (mail > 0 ? ' +' + mail : ''),
        }}
        rank={
          look ? (
            <Force />
          ) : (
            <span className="rank__meaning" lang="vi">
              {name}
            </span>
          )
        }
        purse={<span aria-hidden="true">{touch ? gauge + ' / ' + need : t('fight.souls', { now: gauge, need })}</span>}
        growth={{ label: t('fight.soulsFor'), value: gauge / need, text: t('fight.soulsNow', { now: gauge, need }) }}
      />
    </>
  );
}
