/** More builds have come together than a device has room for. He says which ones stay, and hears first what that deletes. */
import { useState } from 'react';
import type { Say } from '../../../i18n';
import { gather } from '../../../storage/tower';
import { listsOf, markOf, presetKey, ROOM, type Lists, type NamedBuild, type Preset } from '../../../tower/profile';
import { Button } from '../../parts/Button';
import { Confirm } from '../../parts/Confirm';
import { Answers } from './Answers';
import type { toChoose } from './sides';

type Kind = 'builds' | 'presets';
const marksOf = ({ builds, presets }: Lists) => ({ builds: builds.map(markOf), presets: presets.map(presetKey) });

/** Those that are on this device, because he knows them, and then the ones he has done best with, while there is room. */
function atFirst(all: Lists): Record<Kind, string[]> {
  const mine = gather();
  const [marks, own] = [marksOf(all), mine ? marksOf(listsOf(mine)) : { builds: [], presets: [] }];
  const best = marksOf({ ...all, builds: [...all.builds].sort((a, b) => b.best - a.best) });
  const pick = (kind: Kind) => [...new Set([...own[kind].filter((mark) => marks[kind].includes(mark)), ...best[kind]])].slice(0, ROOM[kind]);
  return { builds: pick('builds'), presets: pick('presets') };
}

const buildNote = (t: Say, { blade, formation, bond, attempts, best, parries }: NamedBuild) =>
  [t(`short.${blade}`), t(`short.${formation}`), bond && t(`short.${bond}`), t('practice.sessions', { all: attempts, kills: best, parries })].filter(Boolean).join(' · ');
const presetNote = (t: Say, { build: { skills, weapon, charm } }: Preset) =>
  `${skills.length ? skills.map((skill) => t(`school.${skill}`)).join(', ') : t('saves.noSkills')} · ${t(`school.${weapon}`)} · ${t(`school.${charm}`)}`;

interface Row {
  mark: string;
  name: string;
  note: string;
}

function Pick({ t, label, room, rows, chosen, turn }: { t: Say; label: string; room: number; rows: readonly Row[]; chosen: readonly string[]; turn(mark: string): void }) {
  return (
    <div className="saves-pick" role="group" aria-label={label}>
      <h3 className="menu__label">{label}</h3>
      <p className="saves-pick__count" role="status">
        {t('saves.chosen', { now: chosen.length, room })}
      </p>
      <ul>
        {rows.map(({ mark, name, note }) => {
          const on = chosen.includes(mark);
          return (
            <li key={mark}>
              <button type="button" aria-pressed={on} disabled={!on && chosen.length >= room} onClick={() => turn(mark)}>
                <i className="lozenge" data-on={on} />
                <span>
                  <bdi className="display">{name}</bdi>
                  <small>{note}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface ChooseProps extends NonNullable<ReturnType<typeof toChoose>> {
  t: Say;
  /** What is asked under the list, where there is one place for it: whether the others may go, or about something else. */
  asked: '' | 'this' | 'other';
  ask(open: boolean): void;
  keep(lists: Lists): void;
}

export function Choose({ t, all, waiting, builds, presets, asked, ask, keep }: ChooseProps) {
  const [picked, choose] = useState(() => atFirst(all));
  // One that was deleted elsewhere meanwhile must not hold a place that he cannot give up.
  const marks = marksOf(all);
  const still = (kind: Kind) => picked[kind].filter((mark) => marks[kind].includes(mark));
  const chosen: typeof picked = { builds: still('builds'), presets: still('presets') };
  const turn = (kind: Kind) => (mark: string) => {
    ask(false);
    choose({ ...chosen, [kind]: chosen[kind].includes(mark) ? chosen[kind].filter((it) => it !== mark) : [...chosen[kind], mark] });
  };
  // A list that fits stays as it is.
  const kept: Lists = {
    builds: builds ? all.builds.filter((it) => chosen.builds.includes(markOf(it))) : all.builds,
    presets: presets ? all.presets.filter((it) => chosen.presets.includes(presetKey(it))) : all.presets,
  };
  const dropped = all.builds.length - kept.builds.length + all.presets.length - kept.presets.length;
  const only = waiting ? waiting.builds.length + waiting.presets.length : 0;
  return (
    <section className="settings__part">
      <p>{t('saves.chooseText')}</p>
      {only > 0 && <p>{t('saves.waiting', { n: only })}</p>}
      {builds && (
        <Pick
          t={t}
          label={t('saves.choose')}
          room={ROOM.builds}
          rows={all.builds.map((it) => ({ mark: markOf(it), name: it.name, note: buildNote(t, it) }))}
          chosen={chosen.builds}
          turn={turn('builds')}
        />
      )}
      {presets && (
        <Pick
          t={t}
          label={t('saves.choosePresets')}
          room={ROOM.presets}
          rows={all.presets.map((it) => ({ mark: presetKey(it), name: t('school.preset', { preset: it.slot + 1 }), note: presetNote(t, it) }))}
          chosen={chosen.presets}
          turn={turn('presets')}
        />
      )}
      {asked === 'this' && (
        <Confirm label={t('saves.drop')} cancel={t('saves.goBack')} onConfirm={() => keep(kept)} onCancel={() => ask(false)}>
          <p>{t('saves.dropAsk', { n: dropped })}</p>
        </Confirm>
      )}
      {!asked && (
        <Answers>
          <Button primary onClick={() => ask(true)}>
            {t('saves.keep', { n: (builds ? kept.builds.length : 0) + (presets ? kept.presets.length : 0) })}
          </Button>
        </Answers>
      )}
    </section>
  );
}
