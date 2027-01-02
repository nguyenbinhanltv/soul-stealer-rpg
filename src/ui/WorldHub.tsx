import { flags } from '../flags';
import { Chart, Glance } from './Chart';
import type { BladePhase } from '../game/types';
import type { Say } from '../i18n';
import { useT } from '../i18n/useT';
import { memberState, present, type Threat } from '../world/hub';
import { actionTip, nextSoul } from '../world/resources';
import { equippedArt } from '../world/arts';
import { memo, useId, type ReactNode } from 'react';
import { current, level, thresholds, type Hero } from '../world/build';
import type { Calling } from '../world/callings';
import { meterSaid, profile, rankSaid } from '../world/progression';
import { HZ, type Frame, type Pose, type Signal } from '../world/protocol';
import { dashIn } from '../world/moves';
import { edge, placeOf } from '../world/rift';
import type { Slot } from '../slots';
import { distance, marks, trails, type Point } from '../world/shore';
import { restOf, type Reason } from '../world/skills';
import { numbered, say, sign, spot, thing } from '../world/say';
import { LOW_HEALTH } from './hud/Vitals';
import { ActionHint, KeyHint } from './parts/Button';
import { Icon } from './parts/icons';
import { Cool, Hex } from './parts/Hex';
import { Mark } from './parts/Mark';
import { Meter } from './parts/Meter';
import { tap } from './parts/tap';
import { Coin, Vital } from './parts/Vital';
import { BLOWS, looks } from './crafts';
import { number, opening, useLines, useWords } from './words';
import { bearing, craftOf, hostile, response, skillsShown } from './worldHud';
import type { Team } from './WorldPanels';
import { portraitOf } from './portraits';

type Live = { hero: Hero; frame: Frame; self: Pose };
export function Readout({
  hero,
  frame: f,
  self,
  loss,
  offline,
  open,
  sheet,
  bladePhase,
}: Live & { bladePhase?: (slot: number) => BladePhase; loss?: number; offline: boolean; sheet?: boolean; open?: () => void }) {
  const c = self.calling ?? 'sword',
    // In a match with equal numbers he may fight as another class, and his arms go by the names that one has for them.
    as = f.duel && c,
    t = useLines(hero, as),
    read = useWords(hero, as);
  const martial = profile(hero),
    n = level(hero.xp);
  const prev = thresholds[n - 1],
    next = thresholds[n];
  const rank = read(martial ? numbered('realm', martial.rank + 1) : say('plan.level', { n })),
    title = hero.name + ' · ' + t(`glossary.${c}`) + ' · ' + read(rankSaid(hero));
  const souls = f.souls + (f.souls < 48 ? ' / ' + (Math.floor(f.souls / 12) + 1) * 12 : '');
  const tip = f.areaPreview && actionTip(f, equippedArt(hero)?.art),
    answer = response(hero, f, self),
    cue = tip ? read(tip) : answer && t(answer);
  const nextBlade = f.areaPreview && nextSoul(f.souls);
  const worn = f.duel
    ? [f.duel.blade]
    : f.practice
      ? (f.practice.scene?.pair ?? (['slash', 'crush'] as const))
      : current(hero).pair;
  const info = worn.map((family) => read(thing(family))).join(' · ');
  const resources = useId();
  const hp = offline ? t('field.cutOff') : self.hp + ' / ' + self.max;
  const coin = <Coin face={portraitOf(c, hero.body)} />;
  return (
    <Vital
      low={self.hp < self.max * LOW_HEALTH}
      sheet={sheet}
      coin={
        open ? (
          <>
            <button
              className="rank__name"
              aria-describedby={resources}
              title={title}
              aria-label={t('hub.character') + ' · ' + title}
              {...tap(open)}
            >
              {coin}
            </button>
            <span className="hub-sr rank__power" id={resources}>
              {t('field.goods', { ash: hero.ash, seals: hero.seals })} · {info} ·{' '}
              {t('field.people', { n: f.online })}
            </span>
          </>
        ) : (
          coin
        )
      }
      info={info}
      seals={
        <>
          <i role="img" aria-label={info}>
            {f.areaPreview && bladePhase && c === 'sword' && !f.duel ? (
              <span className="hub-blades">
                {worn.map((family, i) => {
                  const phase = bladePhase(i);
                  const state = phase === 'orbit' ? 'home' : phase === 'recall' ? 'returning' : 'away';
                  return <span key={family} className={'hub-blade slot--' + state} title={read(thing(family))}>
                    <Icon name="volley" />
                  </span>;
                })}
              </span>
            ) : <Icon name={BLOWS[c][0]} />}
          </i>
          {!offline &&
            (loss ? (
              <b>−{loss} HP</b>
            ) : cue ? (
              <span>{cue}</span>
            ) : f.auto ? (
              <i role="img" aria-label={t('glossary.auto')}>
                <Icon name="wheel" />
              </i>
            ) : null)}
        </>
      }
      health={{ label: t('field.health'), value: offline ? 0 : self.hp / self.max, text: hp }}
      poise={{ label: t('field.poise'), value: (f.poise ?? 100) / 100, text: (f.poise ?? 100) + '%' }}
      rank={<span className="rank__meaning">{rank}</span>}
      purse={
        <span aria-label={f.duel ? info : t('field.souls', { souls })}>
          {f.duel ? read(sign(f.duel.blade)) : nextBlade ? (
            <>{f.souls} <Mark of="next" says={t('field.next')} /> {nextBlade}</>
          ) : souls}
        </span>
      }
      growth={{
        label: martial ? t('glossary.cultivation') : t('field.experience'),
        text: martial ? read(meterSaid(martial)) : number(hero.xp) + ' XP',
        value: martial?.ratio ?? (next ? (hero.xp - prev) / (next - prev) : 1),
      }}
    />
  );
}

const Paths = memo(function Paths({
  area,
  winter,
  iceOpen,
}: {
  area: Frame['area'];
  winter: boolean;
  iceOpen: boolean;
}) {
  return (
    <g fill="rgb(var(--iron-9))" stroke="rgb(var(--iron-9))" strokeLinejoin="round">
      {trails(area, winter).map((line, i) => (
        <polyline key={i} strokeWidth="3.5" points={line.map((p) => p.x + ',' + p.z).join(' ')} fill="none" />
      ))}
      {Object.entries(marks(area)).map(([id, p]) => (
        <circle
          key={id}
          cx={p.x}
          cy={p.z}
          r={id === 'dock' ? 7 : id === 'boss' || id === 'gate' ? 9 : id.startsWith('camp') ? 4 : 2.4}
        />
      ))}
      {area === 'shore' && (
        <g fill="rgb(var(--iron-3))" stroke="rgb(var(--paper))" strokeWidth=".55" strokeLinecap="round">
          <path d="M-9 71H-3L-4 73H-8ZM-7 73H-5L-4 76H-8Z" />
          <path d="M4 73H10M7 72V76M5 77L7 75L9 77" fill="none" stroke="rgb(var(--iron-3))" strokeWidth="1.2" />
          <circle cx="7" cy="71.3" r="1.2" />
        </g>
      )}
      {area === 'shore' ? (
        <path
          stroke="rgb(var(--iron-5))"
          strokeWidth=".45"
          fill="none"
          d="M10 76V80M14 76V80M18 76V80M-5 78a5 5 0 1 1 10 0a5 5 0 1 1 -10 0"
        />
      ) : (
        <path
          stroke="rgb(var(--iron-1))"
          opacity=".72"
          strokeWidth="7"
          d={winter && iceOpen ? 'M-155 -15H-40M-30 -15H155' : winter ? 'M-155 -15H155' : 'M-155 -15H25M35 -15H155'}
        />
      )}
    </g>
  );
});

type Group = { frame: Frame; self: Pose; actors: Pose[]; team?: Team; ping?: Signal };
export function Compass({ frame: f, self, actors, team, ping, dest }: Group & { dest?: Point | null }) {
  // A hunt goes over the same ground as the shore and the lake.
  const away = (f.run && f.run.kind !== 'hunt') || f.duel || f.practice,
    turned = `rotate(${180 - (self.face * 180) / Math.PI})`;
  const pin = !away && dest && distance(self, dest) > 2 ? bearing(self, dest) : null;
  const crack = !away && !f.run && f.rift?.left ? placeOf(f.area, f.rift.camp) : null,
    rift = crack && distance(self, crack) > edge ? bearing(self, crack) : null;
  // Whoever calls stands outside, or has left their body there.
  const call = !away && !f.run && ping?.area === f.area ? bearing(self, ping) : null;
  return (
    <svg viewBox="-34 -34 68 68" className="hub-compass" aria-hidden="true">
      <g transform={`translate(${-self.x} ${-self.z})`} opacity={flags.chart ? undefined : '.82'}>
        {!away &&
          (flags.chart ? (
            <>
              <Chart area={f.area} winter={f.winter} iceOpen={f.iceOpen} />
              <g transform={`translate(${self.x} ${self.z})`}>
                <Glance turned={turned} />
              </g>
            </>
          ) : (
            <Paths area={f.area} winter={f.winter} iceOpen={f.iceOpen} />
          ))}
        {actors.map((a) => {
          if (a.id === self.id || !a.hp || distance(self, a) > 31) return null;
          const foe = hostile(a, f);
          if (!foe && !team?.members.some((m) => m.id === a.id)) return null;
          return (
            <circle
              key={a.id}
              cx={a.x}
              cy={a.z}
              r={foe ? (flags.chart ? 1.6 : 1.35) : 1.9}
              fill={foe ? 'rgb(var(--danger))' : 'rgb(var(--companion))'}
              stroke="rgb(var(--ink))"
              strokeWidth=".5"
            />
          );
        })}
      </g>
      {rift && (
        <path
          transform={`translate(${rift.x} ${rift.z})`}
          fill="none"
          stroke="rgb(var(--divine))"
          strokeWidth="1.3"
          strokeLinejoin="round"
          d="M-.8 -3.6L1 -.8 -1 .6 .8 3.6M-3.4 -1.6A3.8 3.8 0 0 0 -3.4 1.6M3.4 -1.6A3.8 3.8 0 0 1 3.4 1.6"
        />
      )}
      {call && (
        <circle cx={call.x} cy={call.z} r="3.1" stroke="rgb(var(--companion))" strokeWidth="1.2" fill="rgb(var(--iron-1))" />
      )}
      {pin && (
        <path
          transform={`translate(${pin.x} ${pin.z})`}
          fill="rgb(var(--ink))"
          stroke="rgb(var(--soul))"
          strokeWidth="1.2"
          d="M0 -3.6L3.6 0 0 3.6 -3.6 0ZM0 -.4V.4"
        />
      )}
      <path
        fill="currentColor"
        stroke="rgb(var(--ink))"
        strokeWidth={flags.chart ? '.9' : '.6'}
        d={flags.chart ? 'M0 -5.2L3.3 4.4 0 2.7 -3.3 4.4Z' : 'M0 -4L2.4 3.5 0 2.3 -2.4 3.5Z'}
        transform={turned}
      />
      <path fill="currentColor" d="M0 -34L1.4 -32 0 -30 -1.4 -32Z" />
    </svg>
  );
}

export function Companions({ frame: f, self, actors, team, ping, open }: Group & { open: (id: string) => void }) {
  const t = useT('world'),
    read = useWords(undefined);
  const members = team?.members.filter((m) => m.id !== self.id);
  if (!members?.length) return null;
  return (
    <nav className="hub-team" aria-label={t('field.party')}>
      {members.map((m) => {
        const nearby = actors.find((a) => a.id === m.id);
        const who = present(m, f, nearby);
        const distant = !who.here;
        const state = f.areaPreview ? memberState(who, who.here ? f.area : undefined, self) : undefined;
        const status = state ? read(state.detail) :
          m.online === false
            ? t('field.connects')
            : distant
              ? m.arena ? t('glossary.arena') : opening(read(spot(m.area, 'dock')))
              : !nearby
                ? t('field.notSeen')
                : !nearby.hp
                  ? t('field.slain')
                  : '';
        const here = ping?.from === m.id && ping.area === f.area && !distant && m.online !== false && !f.run && !f.duel;
        return (
          <button
            key={m.id}
            {...tap(() => open(m.id))}
            data-low={state?.danger ?? (!!nearby && nearby.hp < nearby.max * LOW_HEALTH)}
            data-danger={state?.danger}
            title={m.name + (status ? ' · ' + status : '')}
          >
            <span>
              {team?.members[0]?.id === m.id && <Mark of="full" says={t('hunts.leader')} />} {m.name}
            </span>
            <span>
              {here && <Mark of="hollow" says={ping.text + ' · ' + Math.ceil(distance(self, ping)) + ' m'} />}{' '}
              {state?.danger && state.sign + ' '}{status || (nearby && nearby.hp + '/' + nearby.max)}
            </span>
            {state ? !m.arena && <Meter label={m.name} value={state.ratio} text={status} /> : !status && nearby && (
              <Meter label={m.name} value={nearby.hp / nearby.max} text={nearby.hp + ' / ' + nearby.max} />
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function Countdown({ ticks }: { ticks: number }) {
  const t = useT('world');
  return <Cool seconds={ticks / HZ} says={(left) => t('field.readyIn', { left })} />;
}

/** Why the skill that he has just asked for did nothing, beside the skills. */
export function Refusal({ frame: f, self, touch, refused }: Pick<Live, 'frame' | 'self'> & { touch: boolean; refused?: [Slot, Reason] }) {
  const t = useT('world');
  if (!refused) return null;
  const [slot, why] = refused,
    left = Math.ceil(restOf(f, self, slot) / HZ);
  // Meanwhile it has become ready.
  if (why === 'rest' && !left) return null;
  return (
    <p className="hub-refusal" role="status">
      {!touch && <ActionHint action={slot} />}
      {why === 'rest' ? t('world.resting', { n: left }) : t(why === 'far' ? 'world.noFoe' : (looks[self.calling ?? 'sword'].reasons[why] ?? 'world.noCircle'))}
    </p>
  );
}

type Controls = Live & {
  touch: boolean;
  trying?: boolean;
  invite?: string;
  mute: boolean;
  refused?: [Slot, Reason];
  actors: readonly Pose[];
  act: (key: 'help' | 'map' | 'party' | 'forge' | 'mute' | 'toggleAuto' | 'dash' | 'slash' | Slot) => void;
};
/** The sign and the name of a skill. As long as he has only the first one it goes by the name his class has always given it.
 * `waits`: the slot of one that lacks something. */
export function face(id: string, calling: Calling, craft: object | undefined, t: Say, length: 'name' | 'short' = 'name', waits?: Slot) {
  const skill = craft && ((waits && looks[calling].waits?.[waits]) ?? looks[calling].skills[id]);
  return skill ? { icon: skill.icon, label: t(skill[length]) } : { icon: BLOWS[calling][1], label: t(length === 'short' ? 'craft.bladesKey' : 'craft.blades') };
}

export function Commands({ hero, frame: f, self, touch, trying, invite, mute, refused, actors, act }: Controls) {
  const c = self.calling ?? 'sword',
    t = useLines(hero, f.duel && c),
    craft = craftOf(f),
    { gauges, Meters } = looks[c],
    [slash] = BLOWS[c];
  const utility = (
    id: 'help' | 'party' | 'forge' | 'map' | 'mute' | 'toggleAuto',
    label: string,
    glyph: ReactNode,
    hint?: ReactNode,
  ) => (
    <button
      key={id}
      aria-label={label}
      title={label}
      aria-pressed={id === 'toggleAuto' ? f.auto : id === 'mute' ? !mute : id === 'party' ? !!invite : undefined}
      {...tap(() => act(id))}
    >
      {hint}
      {glyph}
    </button>
  );
  const hex = (
    id: 'forge' | 'map' | 'toggleAuto' | 'slash' | 'dash' | Slot,
    label: string,
    icon: ReactNode,
    hint: ReactNode,
    ticks = 0,
    { ready = !ticks, ...more }: { ready?: boolean; lacks?: boolean; rings?: ReactNode; 'data-lit'?: boolean } = {},
  ) => (
    <Hex
      key={id}
      label={label}
      aria-pressed={id === 'toggleAuto' ? f.auto : undefined}
      onClick={() => act(id)}
      icon={icon}
      hint={hint}
      ready={ready}
      {...more}
      cool={<Countdown ticks={ticks} />}
    />
  );
  const forge = t('craft.book');
  // Neither the map nor what belongs to the way is of any use in the arena.
  const outside = !trying && !f.arena,
    shown = touch ? [] : skillsShown(f, self, touch, actors);
  const dash = hex('dash', t('glossary.dash'), <Icon name="dash" brushed />, <ActionHint action="dash" />, dashIn(f, self));
  return (
    <>
      {trying ? (
        <nav className="quick hub-trial">
          {utility('toggleAuto', t('glossary.auto'), <Icon name="wheel" />)}
          {utility('mute', t('common.sound'), <Icon name={mute ? 'silence' : 'sound'} />)}
        </nav>
      ) : (
        <nav className="hub-tools" aria-label={t('field.tools')}>
          {touch && outside && utility('forge', forge, <Icon name="book" />)}
          {outside && utility('party', t('hub.company'), <Icon name="party" />, !touch && <ActionHint action="party" />)}
          {utility('help', t('hub.menu'), <Icon name="settings" />, !touch && <KeyHint pad="start">Esc</KeyHint>)}
          {touch &&
            !f.practice &&
            utility(
              'toggleAuto',
              t('glossary.auto'),
              <>
                <Icon name="wheel" />
                <span className="hub-sr">Auto</span>
              </>,
            )}
          {!touch && flags.keys && outside && utility('forge', forge, <Icon name="book" />, <ActionHint action="book" />)}
          {invite && (
            <button className="hub-invite" {...tap(() => act('party'))}>
              {invite}
            </button>
          )}
        </nav>
      )}
      {!touch && (
        <nav className="arsenal hub-keys" aria-label={t('controls.list')} data-many={shown.length > 1 || undefined}>
          {!flags.keys && outside && hex('forge', forge, <Icon name="book" />, <ActionHint action="book" />)}
          {!flags.keys && outside && hex('map', t('hub.map'), <Icon name="map" />, <ActionHint action="map" />)}
          {!trying &&
            !f.practice &&
            hex('toggleAuto', t('glossary.auto'), <Icon name="wheel" />, <ActionHint action="toggleAuto" />)}
          {hex('slash', t('craft.cut') + ' / ' + t('glossary.parry'), <Icon name={slash} brushed />, <ActionHint action="slash" />)}
          {flags.keys && dash}
          {shown.map(({ slot, id, rest, lacks, lit }) => {
            const { icon, label } = face(id, c, craft, t, 'name', lacks && slot),
              Rings = craft && gauges?.[slot];
            return hex(slot, label, <Icon name={icon} brushed />, <ActionHint action={slot} />, rest, {
              ready: !rest && !lacks,
              lacks: !!lacks,
              ...(craft && { rings: Rings && <Rings craft={craft} />, 'data-lit': lit }),
            });
          })}
          {!flags.keys && dash}
          {craft && Meters && (
            <div className="sr-only">
              <Meters craft={craft} t={t} />
            </div>
          )}
          <Refusal frame={f} self={self} touch={false} refused={refused} />
        </nav>
      )}
    </>
  );
}

/** Lives inside the modal, outside the inert controls. Its size stays fixed when a warning lands. */
export function Watch({self, threat, combat}: {self: Pose; threat?: Threat; combat: boolean}) {
  const t = useT('world'),
    read = useWords(undefined);
  return (
    <aside className="world-watch" aria-label={t('field.fightGoesOn')} data-danger={!!threat || self.hp < self.max * 0.3}>
      <b>{self.hp} / {self.max}</b>
      <span role="status">
        {threat ? (
          <>
            <i style={{display:'inline-block', transform:'rotate(' + (threat.direction.turn ?? 0) * 45 + 'deg)'}}>
              <Mark of={threat.direction.turn === null ? 'full' : 'next'} says={read(threat.direction.name)} />
            </i> {read(threat.said)}
          </>
        ) : combat ? t('field.inFight') : t('field.playing')}
      </span>
      <em style={{width: Math.max(0, self.hp / self.max) * 100 + '%'}} />
    </aside>
  );
}
