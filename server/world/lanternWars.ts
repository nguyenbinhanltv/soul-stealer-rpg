import { randomUUID } from 'node:crypto';
import { requireRule } from '../../src/world/rules';
import { readyToFight, signed, warTimes, type Banner, type Match } from '../../src/world/versus';
import type { Hall, HallData } from './hall';
import type { Client } from 'pg';
import { blocked, standing } from '../../src/world/community';
import { entry, record } from './guilds';
const hour = 3600000,
  minute = 60000;
/** How long after the appointed time a war can still begin. */
export const gathering = 90000;
/** Whose places on the shore are kept from five minutes before a war: of the four who begin it until they had time to
 * come, of the substitutes until the break is over. */
export function seatsFor(wars: Banner[], now: number) {
  const soon = wars.filter((w) => w.confirmed && w.at - 5 * minute <= now);
  const last = (warTimes.half + warTimes.rest + 5) * 1000;
  const whole = soon.filter((w) => now < w.at + gathering && w.squads.flat().length === 4);
  return {
    starters: whole.flatMap((w) => w.squads.flat()),
    subs: soon.filter((w) => now < w.at + gathering + last).flatMap((w) => signed(w).slice(w.squads.flat().length)),
  };
}
export function scheduled(data: HallData, guild: string) {
  return data.wars?.find((w) => w.guilds.includes(guild));
}
function remove(tx: Hall, w: Banner) {
  tx.data.wars = tx.data.wars!.filter((x) => x !== w);
  for (const id of w.squads.flat()) {
    const b = tx.get(id).journey?.record;
    if (b?.banner?.id === w.id) delete b.banner;
  }
}
export function expireWars(tx: Hall) {
  const { fighting } = tx.req;
  for (const w of tx.data.wars ?? []) {
    // The time to gather is over, with some seconds to spare for a match that began at its very end, and nobody of them
    // plays. Either they never began or the region of the match has stopped.
    const idle = !!fighting && w.at + gathering + 20000 <= tx.now && !signed(w).some((id) => fighting.includes(id));
    if (!idle && w.at + 14 * minute > tx.now && (w.confirmed || w.at >= tx.now)) continue;
    const full = w.squads.every((s) => s.length === 2),
      reason = !w.confirmed ? 'Chưa nhận lời' : full ? 'Không có kết quả' : 'Không đủ người';
    for (const g of tx.data.guilds)
      if (w.guilds.includes(g.id)) entry(g, ['Giữ đèn', w.names.join(' – '), reason, 'Đã hủy'].join(' · '), tx.now);
    for (const id of signed(w)) tx.words.set(id, 'Lịch giữ đèn đã hủy · ' + reason);
    remove(tx, w);
  }
}
export function warAction(tx: Hall, cmd: string) {
  const { id, now, data } = tx,
    g = tx.guild(id);
  requireRule(g && !g.closing && readyToFight(tx.get(id), now) && tx.here(id), 'Cần thuộc bang, đủ điều kiện và đang ở bến');
  const me = g.members.find((m) => m.id === id)!,
    staff = me.rank >= 2;
  const [op, other, n] = cmd.split(':'),
    w = scheduled(data, g.id);
  if (op === 'invite') {
    const b = data.guilds.find((a) => a.id === other);
    requireRule(
      staff && !w && b && b !== g && !b.closing && !scheduled(data, b.id) && ['5', '15', '60'].includes(n),
      'Hai bang cần còn lịch trống',
    );
    requireRule(tx.canContact(b.owner), 'Không thể mời');
    (data.wars ??= []).push({
      id: randomUUID(),
      guilds: [g.id, b.id],
      names: [g.name, b.name],
      at: now + Number(n) * 60000,
      squads: [[], []],
      confirmed: false,
      subs: [null, null],
    });
    return 'Đã hẹn giờ giữ đèn';
  }
  requireRule(w && w.id === other, 'Lịch đấu đã thay đổi');
  const side = w.guilds[0] === g.id ? 0 : 1;
  if (op === 'cancel') {
    requireRule(staff && now < w.at, 'Trận đã chốt');
    remove(tx, w);
    return 'Đã hủy lịch đấu';
  }
  requireRule(now < w.at, 'Đã khóa danh sách');
  if (op === 'accept') {
    requireRule(staff && side === 1 && !w.confirmed, 'Cần phó bang nhận lời');
    w.confirmed = true;
    return 'Đã nhận lịch đấu';
  }
  const squad = w.squads[side];
  requireRule(w.confirmed, 'Bang bạn chưa nhận lời');
  if (op === 'sign' || op === 'sub') {
    requireRule(standing(me, now) && now - me.since >= 72 * hour, 'Cần là thành viên và ở bang đủ 72 giờ');
    requireRule(!signed(w).includes(id), 'Đã có tên trong danh sách');
    requireRule(
      signed(w).every((i) => !blocked(tx.get(i), i, tx.get(id), id)),
      'Không thể xếp cùng trận',
    );
    if (op === 'sub') {
      requireRule(!w.subs?.[side], 'Bang đã có người thay');
      w.subs ??= [null, null];
      w.subs[side] = id;
    } else {
      requireRule(squad.length < 2, 'Đã đủ hai người');
      squad.push(id);
    }
  } else if (op === 'withdraw') {
    requireRule(signed(w).includes(id), 'Chưa đăng ký');
    if (w.subs?.[side] === id) w.subs[side] = null;
    else squad.splice(squad.indexOf(id), 1);
    delete tx.get(id).journey!.record!.banner;
  } else requireRule(false, 'Không rõ lịch hẹn');
  // Not for the substitute. An older release would leave it with them for ever.
  for (const who of w.squads.flat()) tx.get(who).journey!.record!.banner = structuredClone(w);
  return op === 'sign'
    ? 'Đã vào danh sách giữ đèn'
    : op === 'sub'
      ? 'Đã ghi tên người thay · Vào sân khi nghỉ giữa hiệp'
      : 'Đã rút khỏi danh sách';
}
export async function closeMatch(db: Client, m: Match) {
  const { rowCount } = await db.query('INSERT INTO world_match(id,detail) VALUES ($1,$2) ON CONFLICT DO NOTHING', [m.id, m]);
  if (!rowCount) return false;
  if (!m.war) return true;
  const row = await db.query('SELECT state FROM world_hall WHERE slot=1 FOR UPDATE');
  const data: HallData = row.rows[0].state;
  const w = data.wars?.find((w) => w.id === m.id);
  // An expired roster can no longer authorize points, even on a late worker retry.
  if (
    !w ||
    !w.confirmed ||
    w.squads.flat().join('/') !== m.members.map((p) => p.id).join('/') ||
    !w.guilds.every((id) => data.guilds.some((g) => g.id === id))
  )
    return false;
  data.wars = data.wars!.filter((v) => v !== w);
  for (const [i, id] of w.guilds.entries()) {
    const g = data.guilds.find((g) => g.id === id)!;
    // A concession counts for a side that has already held a lamp, so two friendly guilds cannot trade flags in seconds.
    if (m.winner === i && (!m.forfeited || m.score[i] > 0)) g.flags++;
    record(g, 'Giữ đèn · ' + w.names.join(' – ') + ' · ' + m.score.join(' – '));
  }
  await db.query('UPDATE world_hall SET state=$1 WHERE slot=1', [data]);
  return true;
}
