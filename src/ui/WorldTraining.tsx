import { useState } from 'react';
import { flags } from '../flags';
import { current, level, resolveHero, thresholds, type Hero } from '../world/build';
import { terms } from '../world/bouts';
import { moves } from '../world/callings';
import { frameData, secondsOf } from '../world/moves';
import { homeOf, skillIn, skillsOf } from '../world/skills';
import { gift, hasStature, meterSaid, periodSaid, profile, rankSaid, realms, weights } from '../world/progression';
import type { Frame, Pose } from '../world/protocol';
import { numbered, say, thing } from '../world/say';
import { number as figure, useLines, useWords } from './words';
import { BLOWS, looks } from './crafts';
import { ActionHint, Button } from './parts/Button';
import { Icon } from './parts/icons';
import { Mark } from './parts/Mark';
import { craftOf } from './worldHud';
import { Might } from './WorldMight';

export type Study = 'skills' | 'traits' | 'stats';
type Props = {
  hero: Hero;
  frame: Frame;
  self: Pose;
  page: Study;
  tab?: string;
  open: (page: Study | 'journal' | 'forge' | 'realm' | 'party' | 'map' | 'help' | 'arena', tab?: string) => void;
  track: (pin: string) => void;
  /** Both fight with the same numbers, whatever they wear. */
  plain?: boolean;
};
const stars = [
  [6, 26],
  [15, 73],
  [28, 43],
  [38, 73],
  [50, 48],
  [61, 23],
  [73, 58],
  [84, 33],
  [91, 71],
  [94, 9],
];
const number = (value: number) => figure(value, 2);
export function Training({ hero, frame, self, page, tab, open, track, plain }: Props) {
  const t = useLines(hero),
    v = useWords(hero);
  const calling = self.calling ?? 'sword',
    move = moves[calling],
    [blow, cast] = BLOWS[calling];
  const rank = profile(hero),
    craftName = t(`glossary.${calling}`),
    worth = (xp: number) => t(rank ? 'plan.cultivated' : 'loadout.xp', { xp });
  const summary = hero.name + ' · ' + craftName + ' · ' + v(rankSaid(hero));
  const stats = resolveHero(hero);
  const rest = number(frame.duel ? secondsOf(terms.rest) : move.rest),
    dash = number(secondsOf((frame.duel ? terms : frameData[calling]).dash.cooldown));
  const craft = craftOf(frame),
    look = looks[calling].skills,
    home = skillIn(calling, homeOf(calling))!.id;
  /** The one that everybody of a calling has from the start. */
  const first = {
    id: 'cast',
    name: t('craft.blades'),
    icon: <Icon name={cast} brushed />,
    hint: <ActionHint action="second" />,
    time: t('chronicle.seconds', { seconds: rest }),
    text: t(look[home]!.says) + ' ' + v((frame.duel ? [frame.duel.blade] : current(hero).pair).map(thing)),
  };
  const skills = [
    {
      id: 'slash',
      name: t('craft.cut'),
      icon: <Icon name={blow} brushed />,
      hint: <ActionHint action="slash" />,
      time: t('arena.basic'),
      text: t(`way.${calling}Line`) + ' ' + t('way.reach', { metres: number(move.reach) }),
    },
    {
      id: 'guard',
      name: t('way.guard'),
      icon: <Icon name="guard" />,
      hint: <ActionHint action="slash" />,
      time: t('way.inTime'),
      text: t('craft.closeRing'),
    },
    ...(craft
      ? skillsOf(calling, craft).map(({ id, slot, move: { cooldown } }) => {
          const face = look[id]!,
            { name, short, icon, says, takes, outside } = { ...face, ...(!craft.still && face.before) },
            text = t(says) + (outside && !frame.duel && !frame.arena ? ' ' + t(outside) : ''),
            own = { name: t(short), whole: t(name), hint: <ActionHint action={slot} /> };
          return id === home
            ? { ...first, ...own }
            : { ...own, id, icon: <Icon name={icon} brushed />, time: takes ? t(takes) : t('world.resting', { n: secondsOf(cooldown) }), text };
        })
      : [first]),
    {
      id: 'dash',
      name: t('glossary.dash'),
      icon: <Icon name="dash" brushed />,
      hint: <ActionHint action="dash" />,
      time: t('chronicle.seconds', { seconds: dash }),
      text: t('way.dash'),
    },
  ];
  const [chosen, choose] = useState(tab ?? 'cast');
  const skill: { whole?: string } & (typeof skills)[number] = skills.find((s) => s.id === chosen) ?? first;
  const nodes = rank
    ? realms.map(([, xp], i) => ({ name: v(numbered('realm', i + 1)), xp }))
    : thresholds.map((xp, i) => ({ name: v(say('plan.level', { n: i + 1 })), xp }));
  const active = rank?.rank ?? level(hero.xp) - 1;
  const [selection, pick] = useState(active);
  const index = Math.min(selection, nodes.length - 1);
  const mark = nodes[index];
  // Nobody changes their gear in the arena. What it is worth stands on the page of the match.
  const gear = () => (frame.arena ? open('arena') : open('forge', 'gear'));
  const orbs = [
    { label: rank ? t('glossary.cultivation') : 'XP', value: number(hero.xp), go: () => open('traits') },
    { label: t('loadout.max'), value: stats.max, go: gear },
    { label: t('craft.blades'), value: rest + ' s', go: () => open('skills', 'cast') },
    { label: t('loadout.power'), value: number(stats.power), go: gear },
    { label: t('loadout.tempo'), value: number(stats.tempo), go: gear },
    { label: t('glossary.dash'), value: dash + ' s', go: () => open('skills', 'dash') },
  ];
  const region = ['forge', 'map', 'party'];
  const nav = (
    [
      ['journal', 'hub.character', 'group'],
      ['forge', 'loadout.gear'],
      ['skills', 'field.techniques'],
      ['traits', 'way.training'],
      ['stats', 'field.figures'],
      ['map', 'hub.map', 'group'],
      ['party', 'hub.company', 'group'],
      ['arena', 'glossary.arena', 'group'],
      ['help', 'hub.menu', 'group'],
    ] as const
  ).filter(([id, , group]) => (!flags.hub || !group) && (frame.arena ? !region.includes(id) : id !== 'arena'));
  return (
    <div className="hub-training">
      <nav role="group">
        {nav.map(([id, name]) => (
          <button
            key={id}
            aria-pressed={page === id}
            onClick={() => {
              if (page !== id) open(id, id === 'forge' ? 'gear' : undefined);
            }}
          >
            {t(name)}
          </button>
        ))}
      </nav>
      {page === 'skills' ? (
        <>
          <div className="hub-skills" data-many={skills.length > 4 || undefined} role="group" aria-label={craftName}>
            {skills.map((s) => (
              <button key={s.id} aria-pressed={s === skill} onClick={() => choose(s.id)}>
                {s.hint}
                <b className="display">{s.name}</b>
                <span className="hub-hex">{s.icon}</span>
                {s.time}
              </button>
            ))}
          </div>
          <section aria-live="polite">
            <h3 className="display">{skill.whole ?? skill.name}</h3>
            <p>{skill.text}</p>
            <Button primary onClick={() => open('traits')}>
              {t('way.toWay')} <Mark of="next" />
            </Button>
          </section>
        </>
      ) : page === 'traits' ? (
        <div className="hub-traits">
          <div className="hub-stars" role="group" aria-label={t('way.marks')}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {nodes.slice(1).map(({ xp }, i) => (
                <line
                  key={xp}
                  x1={stars[i][0]}
                  y1={stars[i][1]}
                  x2={stars[i + 1][0]}
                  y2={stars[i + 1][1]}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray={i < active ? '' : '4 5'}
                />
              ))}
            </svg>
            {nodes.map(({ name, xp }, i) => (
              <button
                key={xp}
                title={name}
                aria-label={name + ' · ' + (i <= active ? t('way.reached') : worth(xp))}
                aria-pressed={index === i}
                data-done={i <= active}
                style={{ left: stars[i][0] + '%', top: stars[i][1] + '%' }}
                onClick={() => pick(i)}
              >
                <Icon name={([blow, 'spring', cast, 'wheel', 'dash', 'autumn'] as const)[i % 6]} />
              </button>
            ))}
          </div>
          <section aria-live="polite">
            <p>
              {craftName} · {worth(hero.xp)}
            </p>
            <h3 className="display">{mark.name}</h3>
            {index === active && rank && (
              <p>
                {v(periodSaid(rank))} · {v(meterSaid(rank))}
              </p>
            )}
            <p>
              {index <= active
                ? t('way.markReached', { xp: worth(mark.xp) })
                : hero.xp < mark.xp
                  ? t('way.markAhead', { more: worth(mark.xp - hero.xp), xp: worth(mark.xp) })
                  : t('way.markDoor', { xp: worth(mark.xp) })}
            </p>
            {hasStature(hero) && index > 0 && <p>{v(gift(weights[index]))}</p>}
            <Button primary onClick={() => open('stats')}>
              {t('way.toFigures')} <Mark of="next" />
            </Button>
            {rank && !frame.arena && <Button onClick={() => open('realm')}>{t('glossary.realm')}</Button>}
            {!frame.run && !frame.duel && !frame.practice && !frame.arena && (
              <Button onClick={() => track(frame.area === 'shore' ? 'shrine' : 'ferry')}>
                {frame.area === 'shore' ? t('way.pinTablet') : t('way.pinHome')}
              </Button>
            )}
          </section>
        </div>
      ) : (
        <>
          <div className="hub-strength">
            <div className="hub-orb">
              {orbs.map((o) => (
                <button key={o.label} onClick={o.go}>
                  <Mark of="full" />
                  <span>
                    {o.label} · {o.value}
                  </span>
                </button>
              ))}
            </div>
            {hasStature(hero) && <Might hero={hero} />}
          </div>
          <p>{summary}</p>
          <p>
            {t('field.poise')} {number(stats.poise)} · {t('arena.set', { n: hero.active + 1 })}
            {plain && ' · ' + t('way.plain')}
          </p>
        </>
      )}
    </div>
  );
}
