import { useState } from 'react';
import { flags } from '../flags';
import { useT } from '../i18n/useT';
import { current, familyName, level, resolveHero, thresholds, type Hero } from '../world/build';
import { terms } from '../world/bouts';
import { craftsmen, moves } from '../world/callings';
import { frameData, secondsOf } from '../world/moves';
import { homeOf, skillIn, skillsOf } from '../world/skills';
import { gift, hasStature, meterSaid, profile, realms, weights, xpText } from '../world/progression';
import type { Frame, Pose } from '../world/protocol';
import { useWords } from './words';
import { looks } from './crafts';
import { ActionHint, Button } from './parts/Button';
import { Icon } from './parts/icons';
import { Mark } from './parts/Mark';
import { BLOWS } from './WorldHub';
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
const number = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
export function Training({ hero, frame, self, page, tab, open, track, plain }: Props) {
  const t = useT('world');
  const calling = self.calling ?? 'sword',
    v = useWords(hero),
    move = moves[calling],
    [blow, cast] = BLOWS[calling];
  const rank = profile(hero),
    unit = rank ? 'tu vi' : 'XP';
  const summary = hero.name + ' · ' + craftsmen[calling].name + ' · ' + v(rank?.title ?? 'Cấp ' + level(hero.xp));
  const stats = resolveHero(hero);
  const rest = number(frame.duel ? secondsOf(terms.rest) : move.rest),
    dash = number(secondsOf((frame.duel ? terms : frameData[calling]).dash.cooldown));
  const craft = craftOf(frame),
    look = looks[calling].skills,
    home = skillIn(calling, homeOf(calling))!.id;
  /** The one that everybody of a calling has from the start. */
  const first = {
    id: 'cast',
    name: v('Phi kiếm'),
    icon: <Icon name={cast} brushed />,
    hint: <ActionHint action="second" />,
    time: rest + ' giây',
    text: t(look[home]!.says) + ' ' + (frame.duel ? [frame.duel.blade] : current(hero).pair).map((id) => v(familyName[id])).join(' · '),
  };
  const skills = [
    {
      id: 'slash',
      name: v('Chém'),
      icon: <Icon name={blow} brushed />,
      hint: <ActionHint action="slash" />,
      time: 'Đánh thường',
      text: craftsmen[calling].line + ' Tầm đánh ' + number(move.reach) + ' m.',
    },
    {
      id: 'guard',
      name: 'Đỡ đòn',
      icon: <Icon name="guard" />,
      hint: <ActionHint action="slash" />,
      time: 'Đúng thời điểm',
      text: v('Chém khi vòng đỏ khép lại để đỡ đòn.'),
    },
    ...(craft
      ? skillsOf(calling, craft).map(({ id, slot, move: { cooldown } }) => {
          const { name, short, icon, says, takes } = look[id]!,
            own = { name: t(short), whole: t(name), hint: <ActionHint action={slot} /> };
          return id === home
            ? { ...first, ...own }
            : { ...own, id, icon: <Icon name={icon} brushed />, time: takes ? t(takes) : t('world.resting', { n: secondsOf(cooldown) }), text: t(says) };
        })
      : [first]),
    {
      id: 'dash',
      name: 'Lướt',
      icon: <Icon name="dash" brushed />,
      hint: <ActionHint action="dash" />,
      time: dash + ' giây',
      text: 'Chọn hướng và lướt khỏi vùng đánh. Né đúng nhịp để vào Tĩnh Thủy.',
    },
  ];
  const [chosen, choose] = useState(tab ?? 'cast');
  const skill: { whole?: string } & (typeof skills)[number] = skills.find((s) => s.id === chosen) ?? first;
  const nodes = rank
    ? realms.map(([name, xp]) => ({ name: v(name), xp }))
    : thresholds.map((xp, i) => ({ name: 'Cấp ' + (i + 1), xp }));
  const active = rank?.rank ?? level(hero.xp) - 1;
  const [selection, pick] = useState(active);
  const index = Math.min(selection, nodes.length - 1);
  const mark = nodes[index];
  // Nobody changes their gear in the arena. What it is worth stands on the page of the match.
  const gear = () => (frame.arena ? open('arena') : open('forge', 'gear'));
  const orbs = [
    { label: rank ? 'Tu vi' : 'XP', value: xpText(hero.xp), go: () => open('traits') },
    { label: 'HP tối đa', value: stats.max, go: gear },
    { label: v('Phi kiếm'), value: rest + ' s', go: () => open('skills', 'cast') },
    { label: 'Lực', value: number(stats.power), go: gear },
    { label: 'Tốc', value: number(stats.tempo), go: gear },
    { label: 'Lướt', value: dash + ' s', go: () => open('skills', 'dash') },
  ];
  const region = ['forge', 'map', 'party'];
  const nav = (
    [
      ['journal', 'Nhân vật', 'group'],
      ['forge', 'Trang bị'],
      ['skills', 'Võ kỹ'],
      ['traits', 'Tu luyện'],
      ['stats', 'Chỉ số'],
      ['map', 'Bản đồ', 'group'],
      ['party', 'Đồng hành', 'group'],
      ['arena', t('glossary.arena'), 'group'],
      ['help', 'Trình đơn', 'group'],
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
            {name}
          </button>
        ))}
      </nav>
      {page === 'skills' ? (
        <>
          <div className="hub-skills" data-many={skills.length > 4 || undefined} role="group" aria-label={craftsmen[calling].name}>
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
              Mạch tu luyện <Mark of="next" />
            </Button>
          </section>
        </>
      ) : page === 'traits' ? (
        <div className="hub-traits">
          <div className="hub-stars" role="group" aria-label="Các mốc tu luyện">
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
                aria-label={name + ' · ' + (i <= active ? 'Đã đạt' : xpText(xp) + ' ' + unit)}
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
              {craftsmen[calling].name} · {xpText(hero.xp)} {unit}
            </p>
            <h3 className="display">{mark.name}</h3>
            {index === active && rank && (
              <p>
                {rank.period} · {v(meterSaid(rank))}
              </p>
            )}
            <p>
              {index <= active
                ? 'Đã đạt mốc '
                : hero.xp < mark.xp
                  ? 'Cần thêm ' + xpText(mark.xp - hero.xp) + ' ' + unit + '. Mốc '
                  : 'Cần phá cảnh để qua mốc '}
              {xpText(mark.xp)} {unit}.
            </p>
            {hasStature(hero) && index > 0 && <p>{v(gift(weights[index]))}</p>}
            <Button primary onClick={() => open('stats')}>
              Xem chỉ số <Mark of="next" />
            </Button>
            {rank && !frame.arena && <Button onClick={() => open('realm')}>Võ cảnh</Button>}
            {!frame.run && !frame.duel && !frame.practice && !frame.arena && (
              <Button onClick={() => track(frame.area === 'shore' ? 'shrine' : 'ferry')}>
                {frame.area === 'shore' ? 'Ghim Bia đá' : 'Ghim đường về bến'}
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
            Tư thế {number(stats.poise)} · Bộ {hero.active + 1}
            {plain ? ' · Trang bị ngoài tỉ thí' : ''}
          </p>
        </>
      )}
    </div>
  );
}
