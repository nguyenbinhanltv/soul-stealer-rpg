import type { Area } from './build';

export type Point = { x: number; z: number };
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** The answers of `distance(a, b) < r` and `<= r`, which most of a map gives without a root. */
export const nearer = (a: Point, b: Point, r: number) => Math.abs(a.x - b.x) < r && Math.abs(a.z - b.z) < r && distance(a, b) < r;
export const within = (a: Point, b: Point, r: number) => Math.abs(a.x - b.x) <= r && Math.abs(a.z - b.z) <= r && distance(a, b) <= r;
/** The same as `distance(a, b) > r`, for whoever is nearly always well inside. */
export const beyond = (a: Point, b: Point, r: number) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > r * 0.999 && distance(a, b) > r;
export const toward = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z);
export const offset = (p: Point, angle: number, d: number) => ({
  x: p.x + Math.sin(angle) * d,
  z: p.z + Math.cos(angle) * d,
});
export const pt = (x: number, z: number): Point => ({ x, z });
export const origin = pt(0, 78);
export const places = {
  dock: { ...origin, label: 'Bến Đèn' },
  forge: { ...pt(-6, 74), label: 'Lò rèn' },
  dummy: { ...pt(7, 74), label: 'Hình nhân' },
  shrine: { ...pt(-43, 13), label: 'Bia đá' },
  grove: { ...pt(-91, -27), label: 'Trúc Lâm' },
  gate: { ...pt(83, -43), label: 'Quỷ Môn' },
  bridge: { ...pt(1, -87), label: 'Cầu trúc' },
  ferry: { ...pt(25, 79), label: 'Vong Thuyền' },
  boss: { ...pt(-71, 77), label: 'Thạch Vệ' },
};
export const lakePlaces = {
  contest: { ...pt(-71, 43), label: 'Bãi tranh đèn' },
  dock: { ...origin, label: 'Bến tuyết' },
  ferry: { ...pt(9, 74), label: 'Về Bến Đèn' },
  ice: { ...pt(-35, -9), label: 'Khe băng' },
  crossing: { ...pt(30, -15), label: 'Cầu đá' },
  shrine: { ...pt(0, -78), label: 'Miếu cổ' },
};

/** A return route inside the lake. The ferry still owns all inter-region travel. */
export function bellRoad(area: Area, p: Point, quests: readonly string[]) {
  if (area !== 'lake' || !quests.includes('lake')) return;
  const { dock, shrine } = lakePlaces;
  if (distance(p, shrine) <= 4) return { action: 'bell-dock', target: dock };
  if (distance(p, dock) <= 4) return { action: 'bell-shrine', target: shrine };
}

export const camps = [
  pt(-30, 36),
  pt(-71, 9),
  pt(-102, -14),
  pt(-85, -52),
  pt(-50, -68),
  pt(-19, -80),
  pt(33, 20),
  pt(62, -4),
  pt(53, -63),
];
const shoreMarks = {
  ...places,
  ...Object.fromEntries(
    camps.map((p, index) => ['camp' + index, { ...p, label: (index < 6 ? 'Bãi trúc ' : 'Bờ chuông ') + ((index % 6) + 1) }]),
  ),
};
export const marks = (area: Area): Record<string, Point & { label: string }> => (area === 'shore' ? shoreMarks : lakePlaces);
export const boardingRadius = 6;
/** Where one goes into the Tower: before the pagoda, west of the dock. It is no landmark, because the lobby leads there as well. */
export const towerDoor = pt(-14.6, 68.8);
export const atTower = (p: Point, area: Area) => area === 'shore' && within(p, towerDoor, 5);
/** Used both by the party sheet and the region that freezes the party for a crossing. */
export function boarding(p: Point & { hp: number }, area: Area, lit: boolean, fighting: boolean) {
  if (p.hp <= 0) return 'fallen';
  if (!lit) return 'unlit';
  if (fighting) return 'fighting';
  return distance(p, marks(area).ferry) <= boardingRadius ? 'ready' : 'away';
}
export const winterCamps = [pt(0, 24), pt(-34, 10), pt(36, 8), pt(-34, -48), pt(30, -47)];
export const trees = camps.slice(0, 6).flatMap((c, i) => [0, 1, 2].map((k) => offset(c, i + 2.1 * k, 4)));
/** The last stand of bamboo before the bridge is shared by both hunting routes. */
export const bruteCamp = 5;
export const fallLength = 6.5,
  fallHalfWidth = 1.25;
export function underBamboo(base: Point, angle: number, p: Point) {
  const x = p.x - base.x,
    z = p.z - base.z;
  const along = x * Math.sin(angle) + z * Math.cos(angle);
  const across = x * Math.cos(angle) - z * Math.sin(angle);
  return along >= 0 && along <= fallLength && Math.abs(across) < fallHalfWidth;
}
export const safe = (p: Point) => nearer(p, origin, 24);
export const edgeX = 154,
  edgeZ = 112;
export const stones = [pt(-14, 46), pt(-57, 28), pt(-65, -33), pt(45, 36), pt(53, -33), pt(8, -64), pt(86, 14)];

/** The ink map and the trails painted on the ground use the same waypoints. */
export function trails(area: Area, winter: boolean) {
  if (area === 'lake') {
    const pass = winter ? lakePlaces.ice.x : lakePlaces.crossing.x;
    return [[origin, pt(0, 22), pt(pass, 0), pt(pass, -40), lakePlaces.shrine]];
  }
  return [
    [origin, camps[0], places.shrine, ...camps.slice(1, 6), places.bridge],
    [origin, camps[6], camps[7], places.gate, camps[8], places.bridge],
    [camps[0], camps[6]],
    [places.boss, origin, places.ferry],
    [camps[2], places.grove, camps[3]],
  ];
}

export function constrain(p: Point, area: Area, winter: boolean, iceOpen = true) {
  p.x = Math.max(-edgeX, Math.min(edgeX, p.x));
  p.z = Math.max(-edgeZ, Math.min(edgeZ, p.z));
  if (area === 'lake') {
    if (Math.abs(p.z + 15) < 6 && ((winter && !iceOpen) || Math.abs(p.x - (winter ? -35 : 30)) > 5))
      p.z = p.z < -15 ? -21 : -9;
  } else
    for (const rock of stones) {
      if (nearer(p, rock, 2.1)) Object.assign(p, offset(rock, toward(rock, p), 2.1));
    }
}
export function move(p: Point, dx: number, dz: number, step: number, area: Area, winter: boolean, iceOpen = true) {
  const scale = step / Math.max(1, Math.hypot(dx, dz));
  p.x += dx * scale;
  p.z += dz * scale;
  constrain(p, area, winter, iceOpen);
}
