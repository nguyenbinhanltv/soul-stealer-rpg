import { memo, type MouseEvent } from 'react';
import { boons, trailHint } from '../world/huntingGrounds';
import { campStatus } from '../world/route';
import { camps, distance, marks, stones, trails, type Point } from '../world/shore';
import type { Frame, Pose, Reply, Signal } from '../world/protocol';
import type { Area } from '../world/build';
import { present } from '../world/hub';
import { useT } from '../i18n/useT';
import { joined, spot, thing } from '../world/say';
import { Strokes, type IconName } from './parts/icons';
import { opening, placeIn, signIn, useWords } from './words';
import { RiftMark } from './WorldRift';

type Props = {
  frame: Frame;
  self: Pose;
  goal: string;
  actors: Pose[];
  team?: Extract<Reply, { op: 'team' }>;
  ping?: Signal;
  /** The points of the pinned job in this region, with the time left where one rests. */
  job?: { id: string; left: string }[];
  select: (id: string) => void;
};
const shift = (p: Point) => 'translate(' + p.x + ' ' + p.z + ')';
// Leave room for the player, a party signal and the tracked destination on the very same landmark.
const labels: Record<string, [number, number, 'middle' | 'start' | 'end']> = {
  dock: [-9, 20, 'end'],
  ferry: [6, 19, 'start'],
  boss: [0, -16, 'middle'],
  bridge: [0, -15, 'middle'],
  shrine: [0, -16, 'middle'],
  grove: [-12, 2, 'end'],
  gate: [15, 3, 'start'],
  ice: [-16, 0, 'end'],
  crossing: [16, 6, 'start'],
};
const ridge = 'M-17 7L-9 -1 -6 2 0 -8 5 -2 8 -4 16 7M-8 6L0 -8 2 -2M1 -4L-2 4M7 0L10 5';
const bamboo = 'M0 7L-2 -6M-1 1Q-5 -4 -7 0M-2 -4Q2 -8 4 -6M2 7L6 -5M4 2L9 0M3 4L1 -1';
const water = 'M-10 0Q-5 -2 0 0T10 0M-6 4H6';

const Terrain = memo(function Terrain({ area, winter, open }: { area: Area; winter: boolean; open: boolean }) {
  const lake = area === 'lake';
  return (
    <g className="world-atlas__terrain" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path
        d="M-155 -102Q-101 -115 -67 -110T18 -113Q85 -109 150 -87L153 15 150 100Q83 113 22 108T-150 96Z"
        fill="url(#ink-hills)"
      />
      <g stroke="currentColor" opacity=".24" strokeWidth=".8">
        <path d="M-154 -83Q-128 -70 -113 -83T-65 -93M-142 -74Q-122 -68 -109 -79T-75 -91M75 -98Q110 -73 150 -80M90 -96Q125 -72 143 -77" />
        <path d="M-154 36Q-113 23 -104 57T-121 99M-144 42Q-110 33 -108 63T-119 90M143 -1Q109 36 98 31T82 49Q75 72 60 74M149 20Q113 40 98 37T85 59" />
        {[
          [118, -60, 1.4],
          [-115, 72, 1],
          [-94, -91, 0.9],
          [102, 62, 1.2],
          [-122, 57, 1.3],
        ].map(([x, y, k]) => (
          <path d={ridge} key={x} transform={`translate(${x} ${y}) scale(${k})`} />
        ))}
        {!lake &&
          [
            [-119, 0],
            [-105, 14],
            [-55, 48],
            [-58, -40],
            [-27, -43],
            [-73, -29],
          ].map(([x, y]) => <path d={bamboo} key={x} transform={`translate(${x} ${y})`} />)}
        {!lake && stones.map((p, i) => <path key={i} d="M-3 2L-2 -1 1 -2 3 2Z" transform={shift(p)} />)}
      </g>
      {lake ? (
        <g stroke="currentColor">
          <path d="M-153 -15H153" strokeWidth="12" opacity=".14" />
          <path d="M-153 -21H153M-153 -9H153" opacity=".48" strokeWidth=".8" />
          <path d={winter ? 'M-35 -22V-8' : 'M30 -22V-8'} strokeWidth="10" opacity={open ? '.6' : '.12'} />
          {[-119, -75, 1, 83, 127].map((x) => (
            <path key={x} d={water} transform={`translate(${x} -17)`} opacity=".4" />
          ))}
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth=".8">
          <ellipse cx="0" cy="78" rx="24" ry="24" opacity=".24" />
          <ellipse cx="0" cy="78" rx="21" ry="21" opacity=".12" />
          <path d="M20 91Q12 59 23 60T54 99" opacity=".3" />
          <path d={water} transform="translate(34 86)" opacity=".5" />
          <path d={water} transform="translate(25 67)" opacity=".28" />
        </g>
      )}
      {trails(area, winter).map((path, i) => {
        const points = path.map((p) => p.x + ',' + p.z).join(' ');
        return (
          <g key={i} stroke="currentColor">
            <polyline points={points} strokeWidth="4" opacity=".09" />
            <polyline points={points} strokeWidth="1.2" strokeDasharray="2.5 3" opacity=".76" />
          </g>
        );
      })}
    </g>
  );
});

/** The landmark meant by a touch at this place, if there is one within reach. */
export function nearest(points: Record<string, Point>, at: Point, reach: number): string | undefined {
  let found: string | undefined;
  for (const [id, p] of Object.entries(points)) {
    const d = distance(p, at);
    if (d > reach) continue;
    reach = d;
    found = id;
  }
  return found;
}

export function Atlas({ frame: f, self, actors, goal, team, ping, job = [], select }: Props) {
  const t = useT('world'),
    read = useWords(undefined);
  const lake = f.area === 'lake';
  const points = marks(f.area);
  /** On a hunt nothing here can be chosen. The map tells where it goes next and who of the party is there. */
  const hunt = f.run?.kind === 'hunt' ? f.run : undefined;
  const active = hunt ? hunt.goal : points[goal];
  const shown = Object.entries(points).filter(
    ([id]) =>
      labels[id] && (id === goal || job.some((j) => j.id === id) || !(lake && id === (f.winter ? 'crossing' : 'ice'))),
  );
  function touch(e: MouseEvent<SVGSVGElement>) {
    const label =
      e.target instanceof SVGElement && e.target.closest('text, [data-job]')?.closest<SVGElement>('[data-mark]');
    const grid = e.currentTarget.getScreenCTM();
    if (label) return select(label.dataset.mark!);
    if (!grid) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(grid.inverse());
    // The marks are smaller than a fingertip, and some stand closer together than two of them.
    const finger = (e.nativeEvent as PointerEvent).pointerType !== 'mouse';
    const places = { ...Object.fromEntries(shown), ...(!lake && Object.fromEntries(camps.map((c, i) => ['camp' + i, c]))) };
    const id = nearest(places, { x, z: y }, finger ? Math.max(11, 22 / grid.a) : 11);
    if (id) select(id);
  }
  return (
    <svg
      className="world-atlas"
      viewBox="-162 -119 324 232"
      role="img"
      aria-label={t('field.mapOf', { place: read(thing(f.area)) })}
      data-still={!!hunt || undefined}
      onClick={hunt ? undefined : touch}
    >
      <defs>
        <radialGradient id="ink-hills">
          <stop stopColor="currentColor" stopOpacity=".12" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Terrain area={f.area} winter={f.winter} open={f.iceOpen} />
      {!lake &&
        !hunt &&
        camps.map((c, i) => {
          const id = 'camp' + i;
          return (
            <g className="world-atlas__point" key={id} data-mark={id} transform={shift(c)}>
              <title>{opening(read(joined(spot(f.area, id), campStatus(f, i), f.areaPreview && trailHint(i))))}</title>
              <circle r="10" fill="transparent" />
              {!(f.rift?.left && f.rift.camp === i) && (
                <path
                  d="M0 -4L4 0L0 4L-4 0Z"
                  fill={f.camps.includes(i) ? 'currentColor' : 'rgb(var(--ink))'}
                  stroke="currentColor"
                  strokeOpacity=".72"
                />
              )}
            </g>
          );
        })}
      {!lake && !hunt && f.areaPreview && boons.map((b, i) => (
        <g key={i} transform={shift(b)} stroke="currentColor" fill="none" pointerEvents="none">
          <title>{t('field.boon')}</title>
          <path d="M-3 3H3M-2 3V-2L0 -4L2 -2V3M-2 0H2" strokeWidth="1.1" />
        </g>
      ))}
      {!hunt && <RiftMark rift={f.rift} area={f.area} />}
      {shown.map(([id, b]) => {
        const [x, y, anchor] = labels[id];
        return (
          <g className="world-atlas__point" key={id} data-mark={id} transform={shift(b)}>
            <circle r="11" fill="transparent" />
            <circle r="7" fill="rgb(var(--ink))" opacity=".9" />
            <g
              transform="scale(.8667) translate(-12 -12)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Strokes name={id as IconName} />
            </g>
            <text x={x} y={y} textAnchor={anchor}>
              {signIn(read, f.area, id)}
            </text>
          </g>
        );
      })}
      {job.map(({ id, left }) => (
        <g className="world-atlas__point" key={id} data-job={id} data-mark={id} transform={shift(points[id])}>
          <title>
            {opening(placeIn(read, f.area, id)) +
              (id === 'forge' ? '' : ' · ' + (left ? t('field.timeLeft', { time: left }) : t('field.canGather')))}
          </title>
          <path
            d="M7 -3V-14L16 -11L7 -8"
            fill={left ? 'rgb(var(--ink))' : 'currentColor'}
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* The forge has no sign of its own on the map. */}
          <text x="18" y="-7">
            {left || (id === 'forge' && signIn(read, f.area, id))}
          </text>
        </g>
      ))}
      <g pointerEvents="none">
        {active && (
          <path
            d="M-11 -5V-11H-5M5 -11H11V-5M11 5V11H5M-5 11H-11V5"
            transform={shift(active)}
            stroke="currentColor"
            strokeWidth="1.4"
            fill="none"
          />
        )}
        {hunt && <path d="M0 -5L5 0L0 5L-5 0Z" transform={shift(hunt.goal)} fill="currentColor" />}
        {actors
          .filter((a) => a.kind === 'ronin' && a.id !== self.id && !team?.members.some((m) => m.id === a.id))
          .map((a) => (
            <circle key={a.id} cx={a.x} cy={a.z} r="2.6" stroke="currentColor" fill="rgb(var(--ink))" />
          ))}
        {team?.members
          .filter((m) => m.id !== self.id)
          .map((m) => present(m, f, actors.find((a) => a.id === m.id)))
          .filter((m) => m.here)
          .map((m) => (
            <path
              key={m.id}
              d="M0 -7L7 0L0 7L-7 0Z"
              transform={shift(m)}
              stroke={m.online === false ? 'var(--text-faint)' : 'rgb(var(--companion))'}
              strokeWidth="2"
              fill="rgb(var(--ink))"
            />
          ))}
        {!f.run && ping?.area === f.area && (
          <circle
            cx={ping.x}
            cy={ping.z}
            r="10"
            stroke="rgb(var(--companion))"
            strokeDasharray="6 2"
            strokeWidth="1.4"
            fill="none"
          />
        )}
        <circle cx={self.x} cy={self.z} r="4" fill="currentColor" stroke="rgb(var(--ink))" strokeWidth="1.6" />
        <path d="M-2.5 5L0 9L2.5 5Z" transform={`${shift(self)} rotate(${(-self.face * 180) / Math.PI})`} fill="currentColor" />
      </g>
    </svg>
  );
}
