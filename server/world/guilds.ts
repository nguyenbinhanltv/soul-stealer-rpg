import { randomUUID } from 'node:crypto';
import { requireRule } from '../../src/world/rules';
import {
  guildName,
  helped,
  notices,
  projectGoal,
  projects,
  permitted,
  contact,
  social,
  type Guild,
  type GuildMember,
} from '../../src/world/community';
import { display, memories } from '../../src/world/heritage';
import { enabled } from '../../src/world/journey';
import { lot } from '../../src/world/workshop';
import type { Hall } from './hall';

const day = 86400000;
const member = (tx: Hall, id: string, rank: number): GuildMember => ({ ...tx.peer(id), rank, since: tx.now, points: 0 });
const dated = (text: string, now: number) => new Date(now).toISOString().slice(0, 10) + ' · ' + text;
// Anybody can add these again and again, so they make room before a line about who joined, left or took over.
const routine = new RegExp(
  ' góp (\\d+ điểm|bản trưng bày .+)$|Giữ đèn · .+ · Đã hủy$| đổi chức của | · (' + notices.join('|') + ')$',
);
export function record(g: Guild, line: string) {
  g.log.unshift(line);
  while (g.log.length > 36) {
    const old = g.log.findLastIndex((l) => routine.test(l));
    g.log.splice(old > 0 ? old : -1, 1);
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
  const s = tx.friends(m.id);
  s.guild = { id: g.id, rank: m.rank, since: m.since, crest: g.crest, stage: g.stage, closing: g.closing };
}
function announce(tx: Hall, g: Guild, text: string) {
  for (const m of g.members) tx.words.set(m.id, text);
}
function transfer(tx: Hall, g: Guild) {
  const next = g.members.find((m) => m.id === g.successor?.id),
    owner = g.members.find((m) => m.id === g.owner)!;
  requireRule(next && next.id !== owner.id, 'Chưa có người kế nhiệm');
  owner.rank = 2;
  next.rank = 3;
  g.owner = next.id;
  delete g.successor;
  g.active = tx.now;
  set(tx, g, owner);
  set(tx, g, next);
  return entry(g, next.name + ' tiếp quản bang', tx.now);
}
export function maintainGuilds(tx: Hall) {
  for (const g of tx.data.guilds) {
    if (g.closing && g.closing <= tx.now) {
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
        g.members.some((m) => m.id === poll.id)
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
        !(['leave', 'expel'].includes(op) && war.squads.flat().includes(op === 'leave' ? id : who)),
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
    const m = member(tx, id, 0);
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
  if (op === 'exhibit') {
    requireRule(tx.here(id) && !g.closing && enabled(h, 'home'), 'Về Bến Đèn để đặt kỷ vật');
    const picked = display(h);
    requireRule(picked !== undefined && me.display !== memories[picked][0], 'Chọn kỷ vật khác ở Bến nhà');
    me.display = memories[picked][0];
    return entry(g, me.name + ' góp bản trưng bày ' + me.display, now);
  }
  if (op === 'collect') {
    requireRule(me.display, 'Chưa có kỷ vật ở bang');
    delete me.display;
    return 'Đã cất bản trưng bày';
  }
  if (op === 'close' || op === 'cancel') {
    requireRule(chief && !g.successor, 'Cần bang chủ và không có đề cử');
    if (op === 'close') {
      requireRule(!g.closing && who === g.id, 'Xác nhận lại tên bang');
      g.closing = now + 3 * day;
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
    g.members = g.members.filter((m) => m !== out);
    if (g.successor?.id === out.id) delete g.successor;
    if (g.successor?.voters) g.successor.voters = g.successor.voters.filter((x) => x !== out.id);
    delete tx.friends(out.id).guild;
    return entry(g, out.name + ' rời bang', now);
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
      return admit(g, who);
    }
    g.requests = g.requests.filter((r) => r.id !== who);
    return 'Đã từ chối đơn';
  }
  if (op === 'role') {
    const next = Number(value);
    requireRule(staff && target && target.rank < me.rank && /^[012]$/.test(value) && next < me.rank, 'Không thể đổi chức');
    target.rank = next;
    set(tx, g, target);
    return entry(g, me.name + ' đổi chức của ' + target.name, now);
  }
  if (op === 'notice') {
    requireRule(staff && /^[0-5]$/.test(who), 'Cần quyền phó bang');
    requireRule(g.message !== +who, 'Lời nhắn này đang treo');
    g.message = +who;
    return entry(g, me.name + ' · ' + notices[g.message], now);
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
    g.successor = { id: who, end: now + (poll ? 7 * day : day), voters: poll ? [] : undefined };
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
      n = 3;
    } else if (who === 'light') {
      requireRule(s.lamps >= 1, 'Cần một đèn công từ 10 quái đánh tay');
      s.lamps--;
      n = 1;
    }
    requireRule(n, 'Chọn việc đóng góp');
    const shares = g.members.map((m) => helped(g, m));
    g.members.forEach((m, i) => (m.work = shares[i]));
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
