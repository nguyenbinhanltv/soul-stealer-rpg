export function swordArts() {
  return { count: 0, last: -Infinity, damage: 0 };
}

export function answer(arts: ReturnType<typeof swordArts>, tick: number, damage: number) {
  if (tick - arts.last > 240 || damage !== arts.damage) arts.count = 0;
  arts.last = tick;
  arts.damage = damage;
  arts.count = arts.count % 3 + 1;
  return arts.count;
}
