import { memo, useId } from 'react';
import type { Frame } from '../world/protocol';
import { edgeX, edgeZ, lakePlaces, marks, origin, stones, trails, trees } from '../world/shore';

/**
 * The ground under the compass: land in the tone of its season, the waters with their banks, the trails and the places.
 * All of it is darker than whatever moves on it. It is drawn once for an area, and the compass only shifts it.
 */

/** Where summer and autumn begin on the shore, as `seasonAt` has it, and the metres over which one goes into the other. */
export const SEASONS = { summer: -28, autumn: 20, blend: 9 };
/** The pond around the dock, the metres of stone in the middle of it, and the water that runs across the lake. */
export const POND = { radius: 16.2, stone: 6.6 };
export const CHANNEL = { from: -21, to: -9 };
/** Half the width of the way over that water. */
const WAY = 5;

const LAND = { spring: 'rgb(var(--land-spring))', summer: 'rgb(var(--land-summer))', autumn: 'rgb(var(--land-autumn))', winter: 'rgb(var(--land-winter))' };
const WATER = 'rgb(var(--water))';
const BANK = { stroke: 'rgb(var(--soul) / .5)', strokeWidth: '.7' } as const;

function Shore({ id }: { id: string }) {
  const { summer, autumn, blend } = SEASONS;
  return (
    <>
      <defs>
        <linearGradient id={id + 'a'} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={autumn - blend} y2={autumn + blend}>
          <stop stopColor={LAND.autumn} />
          <stop offset="1" stopColor={LAND.spring} />
        </linearGradient>
        <linearGradient id={id + 's'} gradientUnits="userSpaceOnUse" y1="0" y2="0" x1={summer - blend} x2={summer + blend}>
          <stop stopColor={LAND.summer} />
          <stop offset="1" stopColor={LAND.summer} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={-edgeX} y={-edgeZ} width={2 * edgeX} height={2 * edgeZ} fill={`url(#${id}a)`} />
      <rect x={-edgeX} y={-edgeZ} width={edgeX + summer + blend} height={2 * edgeZ} fill={`url(#${id}s)`} />
      <g fill="rgb(var(--ink) / .34)">
        {trees.map((p) => (
          <circle key={p.x + ',' + p.z} cx={p.x} cy={p.z} r="1.5" />
        ))}
        {stones.map((p) => (
          <path key={p.x} d="M-2.2 1.5L-1.5 -1 .7 -1.7 2.3 1.5Z" transform={`translate(${p.x} ${p.z})`} />
        ))}
      </g>
      <g fill={WATER} {...BANK}>
        <ellipse rx="14" ry="27" transform="translate(33 84) rotate(-28.6)" />
        {/* The pond has an arm towards the tower. */}
        <path
          d="M-15.4 -4.7Q-17 -8 -19.3 -12Q-15 -12.3 -11.5 -11.4A16.2 16.2 0 1 1 -15.4 -4.7Z"
          transform={`translate(${origin.x} ${origin.z})`}
        />
      </g>
      <circle cx={origin.x} cy={origin.z} r={POND.stone} fill="rgb(var(--iron-9))" opacity=".55" />
    </>
  );
}

function Lake({ winter, iceOpen }: { winter: boolean; iceOpen: boolean }) {
  const way = winter ? lakePlaces.ice.x : lakePlaces.crossing.x,
    { from, to } = CHANNEL;
  return (
    <>
      <rect x={-edgeX} y={-edgeZ} width={2 * edgeX} height={2 * edgeZ} fill={LAND.winter} />
      <path d={`M${-edgeX} ${from}H${edgeX}V${to}H${-edgeX}Z`} fill={WATER} />
      <path d={`M${-edgeX} ${from}H${edgeX}M${-edgeX} ${to}H${edgeX}`} {...BANK} />
      {(!winter || iceOpen) && <rect x={way - WAY} y={from} width={2 * WAY} height={to - from} fill={LAND.winter} />}
      <circle cx={origin.x} cy={origin.z} r={POND.radius} fill={WATER} {...BANK} />
      <circle cx={origin.x} cy={origin.z} r={POND.stone} fill="rgb(var(--iron-9))" opacity=".55" />
    </>
  );
}

/** What stands at the dock, in the lines of the signs it has on the large map: the anvil, the post to strike at and the planks of the ferry. */
const Dock = () => (
  <g fill="rgb(var(--ink))" stroke="rgb(var(--iron-9))" strokeWidth=".7">
    <path d="M-10 70.5H-2.5L-3.7 73H-8.7ZM-7.4 73H-5L-3.9 76H-8.5Z" />
    <path d="M3.8 73H10.2M7 72V76.4M5 77.4L7 75.2 9 77.4" fill="none" strokeWidth="1.5" />
    <circle cx="7" cy="70.7" r="1.5" />
    <path d="M12 76.8V80.2M15 76.8V80.2M18 76.8V80.2M21 76.8V80.2" strokeWidth=".9" stroke="rgb(var(--ink) / .6)" />
  </g>
);
/** Nobody needs a ring around these. */
const BARE = new Set(['dock', 'forge', 'dummy']);
/** Metres across the sign of a place. */
const WIDE: Record<string, number> = { boss: 7, gate: 7 };

export const Chart = memo(function Chart({ area, winter, iceOpen }: Pick<Frame, 'area' | 'winter'> & { iceOpen: boolean }) {
  const id = useId(),
    lines = trails(area, winter).map((line) => line.map((p) => p.x + ',' + p.z).join(' '));
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {area === 'lake' ? <Lake winter={winter} iceOpen={iceOpen} /> : <Shore id={id} />}
      {/* A trail has an edge of ink, so it can be told from the land it goes over. */}
      {(['rgb(var(--ink) / .5)', 'rgb(var(--iron-9))'] as const).map((stroke, i) => (
        <g key={stroke} fill="none" stroke={stroke} strokeWidth={i ? 2 : 3.6}>
          {lines.map((points) => (
            <polyline key={points} points={points} />
          ))}
        </g>
      ))}
      <g fill="rgb(var(--iron-2))" stroke="rgb(var(--iron-9))" strokeWidth="1.3">
        {Object.entries(marks(area)).map(([name, p]) =>
          (area === 'shore' ? BARE.has(name) : name === 'dock') || (area === 'lake' && name === (winter ? 'crossing' : 'ice')) ? null : (
            <circle key={name} cx={p.x} cy={p.z} r={WIDE[name] ?? (name.startsWith('camp') ? 3.6 : 1.9)} />
          ),
        )}
      </g>
      {area === 'shore' && <Dock />}
    </g>
  );
});

/** Which way he looks, and the ink that closes in around him. It stays where he is, and lies under the foes. */
export function Glance({ turned }: { turned: string }) {
  const id = useId();
  return (
    <>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="34">
        <stop offset=".5" stopColor="rgb(var(--ink))" stopOpacity="0" />
        <stop offset="1" stopColor="rgb(var(--ink))" stopOpacity=".62" />
      </radialGradient>
      <circle r="35" fill={`url(#${id})`} />
      <path fill="rgb(var(--paper) / .15)" d="M0 0L-10 -17.3A20 20 0 0 1 10 -17.3Z" transform={turned} />
    </>
  );
}
