import { randomUUID } from 'node:crypto';
import { requireRule } from '../../src/world/rules';
import {
  guildName,
  helped,
  notices,
  projectGoal,
  projects,
  permitted,
  ranks,
  contact,
  dyes,
  exhibits,
  greetings,
  leadsAWeek,
  lightPrices,
  shares,
  social,
  standing,
  trialTime,
  type Guild,
  type GuildMember,
} from '../../src/world/community';
import { display, memories } from '../../src/world/heritage';
import { enabled } from '../../src/world/journey';
import { lot } from '../../src/world/workshop';
import { signed } from '../../src/world/versus';
import { guideWeek, type Hero } from '../../src/world/build';
import type { Client } from 'pg';
import type { Hall, HallData } from './hall';

const day = 86400000;
const member = (tx: Hall, id: string, rank: number): GuildMember => ({ ...tx.peer(id), rank, since: tx.now, points: 0 });
const dated = (text: string, now: number) => new Date(now).toISOString().slice(0, 10) + ' · ' + text;
/** What the book of a guild keeps longest: 2 who founded, joined, left or took over, 1 what they did together. All else
 * can be written again and again by one person, so it makes room first. */
function weight(line: string) {
  const text = line.slice(13);
  if (/ (mời|đề cử) | đổi chức của /.test(text) && !text.endsWith(' được mời rời bang')) return 0;
  if (/ lập bang .| (gia nhập|rời bang|tiếp quản bang)$/.test(text)) return 2;
  return /^Hoàn thành | treo đèn thứ \d |^Giữ đèn · .+ · \d+ – \d+$/.test(text) ? 1 : 0;
}
export function record(g: Guild, line: string) {
  g.log.unshift(line);
  while (g.log.length > 36) {
    // The new line itself always stays.
    const weights: number[] = g.log.slice(1).map(weight);
    g.log.splice(1 + weights.lastIndexOf(Math.min(...weights)), 1);
  }
}
export function entry(g: Guild, text: string, now: number) {
  record(g, dated(text, now));
  return text;
}
/** One line a day for each giver. */
function gift(g: Guild, m: GuildMember, n: number, now: number) {
  const day = dated('', now),
    line = (sum: number) => day + m.name + ' góp ' + sum + ' điểm';
  const before = m.gave?.day === day ? m.gave.n : 0,
    at = before ? g.log.indexOf(line(before)) : -1;
  if (at >= 0) g.log.splice(at, 1);
  m.gave = { day, n: before + n };
  record(g, line(before + n));
}
/** What a hero shows of the guild when nobody has the book open. */
function set(tx: Hall, g: Guild, m: GuildMember) {
  const s = tx.friends(m.id),
    { id, crest, stage, closing, lights, dye } = g,
    shown = exhibits(g);
  s.guild = {
    ...{ id, rank: m.rank, since: m.since, trial: m.trial },
    ...{ crest, stage, closing, lights, dye, shown: shown.length ? shown : undefined },
  };
}
/** After a change that every member sees at the guild house. */
function showAll(tx: Hall, g: Guild, text: string) {
  for (const m of g.members) set(tx, g, m);
  announce(tx, g, text);
}
/** Runs a change and, only if another copy stands on the shelf afterwards, brings the shelf of all up to date. */
function shelve(tx: Hall, g: Guild, change: () => void) {
  const before = JSON.stringify(exhibits(g));
  change();
  if (JSON.stringify(exhibits(g)) !== before) showAll(tx, g, 'Kệ trưng bày của bang vừa đổi');
}
/** Who may be thanked for leading a newcomer to the shrine. */
export function canLead(h: Hero, now: number) {
  const s = social(h);
  return !!(
    h.linked &&
    enabled(h, 'guild') &&
    s?.guild &&
    h.quests.includes('shrine') &&
    (s.restricted ?? 0) <= now &&
    (s.leads?.week !== guideWeek(now) || s.leads.n < leadsAWeek)
  );
}
export function lead(h: Hero, now: number) {
  requireRule(canLead(h, now), 'Đã đủ người dẫn trong tuần này');
  const s = social(h)!,
    week = guideWeek(now);
  s.led = (s.led ?? 0) + 1;
  s.leads = { week, n: (s.leads?.week === week ? s.leads.n : 0) + 1 };
  return 'Đã dẫn một người mới tới bia đá · Góp cho bang được ' + shares.guide + ' điểm';
}
function announce(tx: Hall, g: Guild, text: string) {
  for (const m of g.members) tx.words.set(m.id, text);
}
function transfer(tx: Hall, g: Guild) {
  const next = g.members.find((m) => m.id === g.successor?.id),
    owner = g.members.find((m) => m.id === g.owner)!;
  requireRule(next?.rank === 2 && next.id !== owner.id, 'Người kế nhiệm phải còn là phó bang');
  owner.rank = 2;
  next.rank = 3;
  g.owner = next.id;
  delete g.successor;
  g.active = tx.now;
  set(tx, g, owner);
  set(tx, g, next);
  return entry(g, next.name + ' tiếp quản bang', tx.now);
}
/** How long a guild waits between the wish to close it and its end, and an offer for whoever is to have it. */
const winding = 3 * day,
  offering = day;
/** What waits for its time ends with the claim of whoever ordered it: `chief` has been given to somebody else, and it was
 * begun after `since`. A game that is on reads the heroes of the members again with their next order.
 *
 * These two are all that a fighter can leave behind to be carried out later. A vote about the head of a guild belongs to
 * those who vote, and ends when the head comes back. Goods on the market cannot be bought or bid for while the link of the
 * seller is new, and come home before that is over. With a bid on them they are sold, like those bought at once. A trade by
 * hand falls through. An appointment of two guilds is an hour away at most and costs nobody anything. Whoever was invited
 * into the guild can be let go again, and a guild that takes the fighter in can be left. */
export async function withdrawOrders(db: Client, chief: string, since: number) {
  const {
    rows: [{ state, now }],
  } = await db.query<{ state: HallData; now: number }>(
    'SELECT state,floor(extract(epoch FROM now())*1000)::float8 AS now FROM world_hall WHERE slot=1 FOR UPDATE',
  );
  const g = state.guilds.find((g) => g.owner === chief),
    closing = !!g?.closing && g.closing - winding >= since,
    offer = !!g?.successor && !g.successor.voters && g.successor.end - offering >= since;
  if (!g || !(closing || offer)) return;
  if (offer) {
    delete g.successor;
    entry(g, 'Đã rút đề cử', now);
  }
  if (closing) {
    delete g.closing;
    entry(g, 'Đã hủy giải tán', now);
  }
  await db.query('UPDATE world_hall SET state=$1 WHERE slot=1', [state]);
  if (!closing) return;
  await db.query("UPDATE world_character SET hero=hero #- '{journey,friends,guild,closing}' WHERE id=ANY($1::uuid[])", [
    g.members.map((m) => m.id),
  ]);
}
export function maintainGuilds(tx: Hall) {
  for (const g of tx.data.guilds) {
    // Not while it is open whose wish that was. Then it waits.
    if (g.closing && g.closing <= tx.now && !tx.people.get(g.owner)?.unsettled) {
      for (const m of g.members) delete tx.friends(m.id).guild;
      announce(tx, g, 'Bang ' + g.name + ' đã giải tán · Kỷ vật vẫn là của bạn');
      tx.data.guilds = tx.data.guilds.filter((x) => x !== g);
      continue;
    }
    const poll = g.successor;
    if (poll && poll.end <= tx.now) {
      if (
        poll.voters &&
        g.active <= tx.now - 30 * day &&
        poll.voters.length > g.members.length / 2 &&
        !tx.people.get(poll.id)?.unsettled &&
        g.members.some((m) => m.id === poll.id && m.rank === 2)
      )
        transfer(tx, g);
      else {
        delete g.successor;
        entry(g, 'Đề cử đã khép', tx.now);
      }
    }
  }
}
export function guildAction(tx: Hall, cmd: string) {
  const { id, now, data } = tx,
    h = tx.get(id),
    s = tx.friends(id);
  requireRule(enabled(h, 'guild') && h.linked, 'Cần liên kết tài khoản để vào bang');
  const [op, who, value] = cmd.split(':');
  const mine = tx.guild(id);
  const war = mine && data.wars?.find((w) => w.guilds.includes(mine.id));
  if (war)
    requireRule(
      !['close', 'offer', 'elect', 'agree'].includes(op) &&
        !(['leave', 'expel'].includes(op) && signed(war).includes(op === 'leave' ? id : who)),
      // From the appointed time on, nobody can withdraw or cancel any more.
      now < war.at ? 'Rút hoặc hủy lịch giữ đèn trước' : 'Đợi trận giữ đèn khép lại',
    );
  const eligible = (id: string) => {
    const h = tx.get(id);
    requireRule(
      h.linked && enabled(h, 'guild') && !tx.guild(id) && (social(h)?.restricted ?? 0) <= now,
      'Kiếm sĩ không thể gia nhập',
    );
  };
  const admit = (g: Guild, id: string) => {
    eligible(id);
    requireRule(!g.closing && g.members.length < 24, 'Bang đang đóng hoặc đã đủ 24 người');
    const m = { ...member(tx, id, 0), trial: now + trialTime };
    g.members.push(m);
    set(tx, g, m);
    for (const x of data.guilds) {
      x.requests = x.requests.filter((r) => r.id !== id);
      x.invited = x.invited.filter((i) => i !== id);
    }
    return entry(g, m.name + ' gia nhập', now);
  };
  if (op === 'create') {
    eligible(id);
    requireRule(tx.here(id) && h.quests.includes('lake'), 'Gióng chuông ở Miếu cổ rồi về bến');
    requireRule(/^[0-3]$/.test(who) && cmd.split(':').length === 3, 'Chọn biểu trưng');
    const name = guildName(value ?? '');
    requireRule(
      !data.guilds.some((g) => g.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi')),
      'Tên bang đã có người dùng',
    );
    const owner = member(tx, id, 3);
    const g: Guild = {
      id: randomUUID(),
      name,
      crest: Number(who),
      owner: id,
      active: now,
      members: [owner],
      requests: [],
      invited: [],
      log: [],
      message: 0,
      points: 0,
      stage: 0,
      flags: 0,
    };
    data.guilds.push(g);
    set(tx, g, owner);
    for (const other of data.guilds) {
      other.requests = other.requests.filter((r) => r.id !== id);
      other.invited = other.invited.filter((i) => i !== id);
    }
    return entry(g, h.name + ' lập bang ' + name, now);
  }
  if (op === 'apply' || op === 'join' || op === 'withdraw') {
    eligible(id);
    const g = data.guilds.find((g) => g.id === who);
    requireRule(g && !g.closing, 'Bang đã đóng');
    if (op === 'withdraw') {
      g.requests = g.requests.filter((r) => r.id !== id);
      g.invited = g.invited.filter((m) => m !== id);
      return 'Đã rút đơn';
    }
    requireRule(permitted(h, id, tx.get(g.owner), g.owner, now), 'Chưa thể liên hệ');
    if (op === 'join') {
      requireRule(g.invited.includes(id), 'Lời mời đã hết');
      return admit(g, id);
    }
    requireRule(
      !g.requests.some((r) => r.id === id) && g.requests.length < 48 && g.members.length < 24,
      'Đã nộp đơn hoặc bang đã đầy',
    );
    contact(h, now);
    g.requests.push(tx.peer(id));
    return 'Đã xin gia nhập ' + g.name;
  }
  requireRule(mine, 'Chưa gia nhập bang');
  const g = mine,
    me = g.members.find((m) => m.id === id)!,
    target = g.members.find((m) => m.id === who),
    staff = me.rank >= 2,
    chief = g.owner === id;
  if (chief) g.active = now;
  const helper = () => requireRule(standing(me, now), 'Tân binh cần 72 giờ hoặc phó bang nhận làm thành viên');
  if (op === 'exhibit') {
    requireRule(tx.here(id) && !g.closing && enabled(h, 'home'), 'Về Bến Đèn để đặt kỷ vật');
    const picked = display(h);
    requireRule(picked !== undefined && me.display !== memories[picked][0], 'Chọn kỷ vật khác ở Bến nhà');
    // Every change reaches the hero of each member.
    requireRule((me.shown ?? 0) <= now - 600000, 'Vừa đặt kỷ vật · Đợi mười phút rồi đổi');
    shelve(tx, g, () => {
      me.display = memories[picked][0];
      me.shown = now;
    });
    return entry(g, me.name + ' góp bản trưng bày ' + me.display, now);
  }
  if (op === 'collect') {
    requireRule(me.display, 'Chưa có kỷ vật ở bang');
    shelve(tx, g, () => delete me.display);
    return 'Đã cất bản trưng bày';
  }
  if (op === 'close' || op === 'cancel') {
    requireRule(chief && !g.successor, 'Cần bang chủ và không có đề cử');
    if (op === 'close') {
      requireRule(!g.closing && who === g.id, 'Xác nhận lại tên bang');
      g.closing = now + winding;
    } else {
      requireRule(g.closing, 'Chưa yêu cầu giải tán');
      delete g.closing;
    }
    for (const m of g.members) set(tx, g, m);
    announce(tx, g, 'Bang ' + g.name + (g.closing ? ' sẽ giải tán sau 72 giờ' : ' không giải tán nữa'));
    return entry(g, g.closing ? 'Chờ giải tán trong 72 giờ' : 'Đã hủy giải tán', now);
  }
  if (op === 'leave' || op === 'expel') {
    const out = op === 'leave' ? me : target;
    requireRule(
      out && out.id !== g.owner && (op === 'leave' || (staff && me.rank > out.rank)),
      'Không thể loại thành viên này',
    );
    shelve(tx, g, () => (g.members = g.members.filter((m) => m !== out)));
    g.takers = g.takers?.filter((x) => x !== out.id);
    if (g.successor?.id === out.id) delete g.successor;
    if (g.successor?.voters) g.successor.voters = g.successor.voters.filter((x) => x !== out.id);
    delete tx.friends(out.id).guild;
    return entry(g, out.name + (op === 'leave' ? ' rời bang' : ' được mời rời bang'), now);
  }
  requireRule(!g.closing, 'Bang đang chờ giải tán');
  if (op === 'invite') {
    requireRule(
      staff && tx.near(who) && tx.canContact(who) && !g.invited.includes(who) && g.invited.length < 48,
      'Không thể mời kiếm sĩ này',
    );
    eligible(who);
    contact(h, now);
    g.invited.push(who);
    return entry(g, me.name + ' mời ' + tx.peer(who).name, now);
  }
  if (op === 'accept' || op === 'deny') {
    requireRule(staff && g.requests.some((r) => r.id === who), 'Không còn đơn hoặc không có quyền');
    if (op === 'accept') {
      requireRule(permitted(h, id, tx.get(who), who, now), 'Không thể liên hệ');
      tx.words.set(who, 'Đã vào bang ' + g.name + (g.greet === undefined ? '' : ' · ' + greetings[g.greet]));
      return admit(g, who);
    }
    g.requests = g.requests.filter((r) => r.id !== who);
    return 'Đã từ chối đơn';
  }
  if (op === 'role') {
    const next = Number(value);
    requireRule(staff && target && target.rank < me.rank && /^[012]$/.test(value) && next < me.rank, 'Không thể đổi chức');
    const recruit = !standing(target, now);
    // A new term as deputy must never revive an offer from a previous term, including one saved by an older release.
    if (g.successor?.id === target.id && (target.rank !== 2 || next !== 2)) delete g.successor;
    target.rank = next;
    if (next) delete target.trial;
    else if (!recruit) target.trial = now + trialTime;
    set(tx, g, target);
    tx.words.set(target.id, 'Chức trong bang · ' + ranks[next]);
    return entry(g, me.name + ' đổi chức của ' + target.name, now);
  }
  if (op === 'notice') {
    requireRule(staff && /^[0-5]$/.test(who), 'Cần quyền phó bang');
    requireRule(g.message !== +who, 'Lời nhắn này đang treo');
    g.message = +who;
    delete g.takers;
    return entry(g, me.name + ' · ' + notices[g.message], now);
  }
  if (op === 'take' || op === 'drop') {
    const on = !!g.takers?.includes(id);
    if (op === 'take') {
      helper();
      requireRule(who === String(g.message) && !on, on ? 'Đã nhận việc này' : 'Bảng tin vừa đổi việc khác');
      g.takers = [...(g.takers ?? []), id];
      return 'Đã nhận việc · ' + notices[g.message];
    }
    requireRule(on, 'Chưa nhận việc này');
    g.takers = g.takers!.filter((i) => i !== id);
    return 'Đã trả việc';
  }
  if (op === 'hours') {
    requireRule(/^(\d|[12]\d|3[01])$/.test(value ?? ''), 'Chọn các buổi trong ngày');
    if (who === 'me') me.hours = +value || undefined;
    else {
      requireRule(who === 'guild' && chief, 'Bang chủ chọn giờ của bang');
      g.hours = +value || undefined;
    }
    return 'Đã ghi giờ hoạt động';
  }
  if (op === 'greet' || op === 'dye') {
    const list = op === 'greet' ? greetings : dyes;
    requireRule(chief && g.stage > 1, 'Bang chủ chọn sau khi dựng Cột cờ');
    requireRule(/^\d$/.test(who) && +who < list.length && g[op] !== +who, 'Chọn mục khác');
    g[op] = +who;
    if (op === 'dye') showAll(tx, g, 'Đèn của bang đổi màu · ' + dyes[+who]);
    return entry(g, me.name + (op === 'greet' ? ' chọn câu chào' : ' chọn màu đèn') + ' · ' + list[+who], now);
  }
  if (op === 'lamps') {
    const n = g.lights ?? 0,
      price = lightPrices[n];
    requireRule(tx.here(id) && g.stage > 0, 'Dựng xong Nhà đèn rồi về Bến Đèn để treo');
    requireRule(price, 'Nhà đèn đã treo đủ bốn đèn');
    requireRule(who === String(n), 'Bang vừa treo thêm đèn · Xem lại giá');
    requireRule(h.ash >= price, 'Thiếu ' + (price - h.ash) + ' tro');
    h.ash -= price;
    g.lights = n + 1;
    const text = me.name + ' treo đèn thứ ' + g.lights + ' cho bang · −' + price + ' tro';
    showAll(tx, g, 'Nhà đèn của bang có thêm một đèn');
    return entry(g, text, now);
  }
  if (op === 'offer' || op === 'elect') {
    const poll = op === 'elect';
    requireRule(
      !g.successor &&
        (poll ? me.rank === 2 && g.active <= now - 30 * day : chief && tx.recent) &&
        target &&
        target.rank === 2,
      'Cần xác minh lại tài khoản và chọn phó bang',
    );
    g.successor = { id: who, end: now + (poll ? 7 * day : offering), voters: poll ? [] : undefined };
    return entry(g, me.name + ' đề cử ' + target.name, now);
  }
  if (op === 'agree') {
    const a = g.successor;
    requireRule(a && a.end > now, 'Đề cử đã hết');
    if (!a.voters) {
      requireRule(id === a.id && tx.recent, 'Cần đúng người nhận và đăng nhập lại');
      return transfer(tx, g);
    }
    requireRule(!a.voters.includes(id), 'Đã bỏ phiếu');
    a.voters.push(id);
    return entry(g, me.name + ' tán thành', now);
  }
  if (op === 'undo') {
    requireRule(g.successor && (chief || g.successor.id === id), 'Không thể hủy');
    delete g.successor;
    return entry(g, 'Đã rút đề cử', now);
  }
  if (op === 'give') {
    requireRule(tx.here(id) && g.stage < projects.length, 'Đến nhà đèn ở bến để đóng góp');
    let n = 0;
    if (who === 'blank') {
      const b = h.journey?.bench;
      requireRule(b && lot(b, 'blank').bound >= 1, 'Cần một phôi khóa');
      lot(b, 'blank').bound--;
      n = shares.blank;
    } else if (who === 'light') {
      requireRule(s.lamps >= 1, 'Cần một đèn công từ 10 quái đánh tay');
      s.lamps--;
      n = shares.light;
    } else if (who === 'guide') {
      requireRule(s.led, 'Dẫn một người mới từ bến tới bia đá trước');
      s.led--;
      n = shares.guide;
    }
    requireRule(n, 'Chọn việc đóng góp');
    const given = g.members.map((m) => helped(g, m));
    g.members.forEach((m, i) => (m.work = given[i]));
    me.work! += n;
    me.points += n;
    g.points += n;
    gift(g, me, n, now);
    const note = me.name + ' góp ' + n + ' điểm';
    if (g.points < projectGoal(g.stage)) return note;
    g.points -= projectGoal(g.stage);
    const done = 'Hoàn thành ' + projects[g.stage];
    announce(tx, g, 'Bang ' + g.name + ' · ' + done);
    for (const m of g.members) {
      const { earned } = tx.friends(m.id);
      if (m.work && !earned.includes(projects[g.stage])) earned.push(projects[g.stage]);
      m.work = 0;
    }
    // What the last gift had left over already belongs to the next work.
    if (g.points) me.work = g.points;
    g.stage++;
    for (const m of g.members) set(tx, g, m);
    return note + ' · ' + entry(g, done, now);
  }
  requireRule(false, 'Thao tác bang không hợp lệ');
}
