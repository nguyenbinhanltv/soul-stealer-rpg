import { randomUUID } from 'node:crypto';
import { requireRule } from '../../src/world/rules';
import {
  guildName,
  helped,
  projectGoal,
  projects,
  permitted,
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
  type Peer,
} from '../../src/world/community';
import { display, memories } from '../../src/world/heritage';
import { enabled } from '../../src/world/journey';
import { lot } from '../../src/world/workshop';
import { signed } from '../../src/world/versus';
import { guideWeek, type Hero } from '../../src/world/build';
import type { Client } from 'pg';
import { joined, listed, numbered, say, takes, textOf, type PlainCode, type Said, type Saying } from '../../src/world/say';
import type { Hall, HallData } from './hall';

const day = 86400000;
const member = (tx: Hall, id: string, rank: number): GuildMember => ({ ...tx.peer(id), rank, since: tx.now, points: 0 });
const dated = (text: string, now: number) => new Date(now).toISOString().slice(0, 10) + ' · ' + text;
/** What the book of a guild keeps longest: 2 who founded, joined, left or took over, 1 what they did together. All else
 * can be written again and again by one person, so it makes room first. */
const weights: Partial<Record<Saying['code'], number>> = {
  'dealings.founded': 2,
  'dealings.joined': 2,
  'dealings.left': 2,
  'dealings.expelled': 2,
  'dealings.tookOver': 2,
  'dealings.workFinished': 1,
  'dealings.lampHung': 1,
  'dealings.warFought': 1,
};
/** The same for a line that an older release has written, which is only a sentence. */
function weight(line: string) {
  const text = line.slice(13);
  if (/ (mời|đề cử) | đổi chức của /.test(text) && !text.endsWith(' được mời rời bang')) return 0;
  if (/ lập bang .| (gia nhập|rời bang|tiếp quản bang)$/.test(text)) return 2;
  return /^Hoàn thành | treo đèn thứ \d |^Giữ đèn · .+ · \d+ – \d+$/.test(text) ? 1 : 0;
}
/** What each line of the book says, as far as that is known. Both are in the same order. */
export function toldOf(g: Pick<Guild, 'log' | 'told'>): (Saying[] | undefined)[] {
  const told = [...(g.told ?? [])];
  return g.log.map((line) => {
    const at = told.findIndex((t) => t.line === line);
    return at < 0 ? undefined : told.splice(0, at + 1)[at].said;
  });
}
export function record(g: Guild, line: string, note: Said) {
  const told = [[...listed(note)], ...toldOf(g)];
  g.log.unshift(line);
  while (g.log.length > 36) {
    // The new line itself always stays.
    const worth = g.log.slice(1).map((l, i) => {
      const said = told[i + 1];
      return said ? (weights[said[0].code] ?? 0) : weight(l);
    });
    const out = 1 + worth.lastIndexOf(Math.min(...worth));
    g.log.splice(out, 1);
    told.splice(out, 1);
  }
  keepTold(g, told);
}
export const keepTold = (g: Pick<Guild, 'log' | 'told'>, told: (Saying[] | undefined)[]) => {
  g.told = told.flatMap((said, i) => (said ? [{ line: g.log[i], said }] : []));
};
export function entry<T extends Said>(g: Guild, said: T, now: number): T {
  record(g, dated(textOf(said), now), said);
  return said;
}
/** One line a day for each giver. */
function gift(g: Guild, m: GuildMember, n: number, now: number) {
  const day = dated('', now),
    given = (sum: number) => say('dealings.gave', { who: { id: m.id, name: m.name }, n: sum }),
    line = (sum: number) => day + textOf(given(sum));
  const before = m.gave?.day === day ? m.gave.n : 0,
    at = before ? g.log.indexOf(line(before)) : -1;
  if (at >= 0) g.log.splice(at, 1);
  m.gave = { day, n: before + n };
  record(g, line(before + n), given(before + n));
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
function showAll(tx: Hall, g: Guild, said: Saying) {
  for (const m of g.members) set(tx, g, m);
  announce(tx, g, said);
}
/** Runs a change and, only if another copy stands on the shelf afterwards, brings the shelf of all up to date. */
function shelve(tx: Hall, g: Guild, change: () => void) {
  const before = JSON.stringify(exhibits(g));
  change();
  if (JSON.stringify(exhibits(g)) !== before) showAll(tx, g, say('dealings.shelfChanged'));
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
  requireRule(canLead(h, now), 'dealings.guideFull');
  const s = social(h)!,
    week = guideWeek(now);
  s.led = (s.led ?? 0) + 1;
  s.leads = { week, n: (s.leads?.week === week ? s.leads.n : 0) + 1 };
  return say('dealings.taughtNewcomer', { n: shares.guide });
}
function announce(tx: Hall, g: Guild, said: Saying) {
  for (const m of g.members) tx.words.set(m.id, said);
}
const who = ({ id, name }: Peer): Peer => ({ id, name });
const greeting = (n: number) => say(`dealings.greeting${n}` as PlainCode);
function transfer(tx: Hall, g: Guild) {
  const next = g.members.find((m) => m.id === g.successor?.id),
    owner = g.members.find((m) => m.id === g.owner)!;
  requireRule(next?.rank === 2 && next.id !== owner.id, 'dealings.heirLeft');
  owner.rank = 2;
  next.rank = 3;
  g.owner = next.id;
  delete g.successor;
  g.active = tx.now;
  set(tx, g, owner);
  set(tx, g, next);
  return entry(g, say('dealings.tookOver', { who: who(next) }), tx.now);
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
    entry(g, say('dealings.offerOff'), now);
  }
  if (closing) {
    delete g.closing;
    entry(g, say('dealings.closingOff'), now);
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
      announce(tx, g, say('dealings.guildClosed', { guild: g.name }));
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
        entry(g, say('dealings.offerOver'), tx.now);
      }
    }
  }
}
export function guildAction(tx: Hall, cmd: string): Said {
  const { id, now, data } = tx,
    h = tx.get(id),
    s = tx.friends(id);
  requireRule(enabled(h, 'guild') && h.linked, 'dealings.guildNeedsAccount');
  const [op, arg, value] = cmd.split(':');
  const mine = tx.guild(id);
  const war = mine && data.wars?.find((w) => w.guilds.includes(mine.id));
  if (war)
    requireRule(
      !['close', 'offer', 'elect', 'agree'].includes(op) &&
        !(['leave', 'expel'].includes(op) && signed(war).includes(op === 'leave' ? id : arg)),
      // From the appointed time on, nobody can withdraw or cancel any more.
      now < war.at ? 'dealings.guildWithdrawFirst' : 'dealings.guildWaitWar',
    );
  const eligible = (id: string) => {
    const h = tx.get(id);
    requireRule(
      h.linked && enabled(h, 'guild') && !tx.guild(id) && (social(h)?.restricted ?? 0) <= now,
      'dealings.cannotJoin',
    );
  };
  const admit = (g: Guild, id: string) => {
    eligible(id);
    requireRule(!g.closing && g.members.length < 24, 'dealings.guildFull');
    const m = { ...member(tx, id, 0), trial: now + trialTime };
    g.members.push(m);
    set(tx, g, m);
    for (const x of data.guilds) {
      x.requests = x.requests.filter((r) => r.id !== id);
      x.invited = x.invited.filter((i) => i !== id);
    }
    return entry(g, say('dealings.joined', { who: who(m) }), now);
  };
  if (op === 'create') {
    eligible(id);
    requireRule(tx.here(id) && h.quests.includes('lake'), 'dealings.bellThenDock');
    requireRule(/^[0-3]$/.test(arg) && cmd.split(':').length === 3, 'dealings.chooseCrest');
    const name = guildName(value ?? '');
    requireRule(
      !data.guilds.some((g) => g.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi')),
      'dealings.nameTaken',
    );
    const owner = member(tx, id, 3);
    const g: Guild = {
      id: randomUUID(),
      name,
      crest: Number(arg),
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
    return entry(g, say('dealings.founded', { who: tx.peer(id), guild: name }), now);
  }
  if (op === 'apply' || op === 'join' || op === 'withdraw') {
    eligible(id);
    const g = data.guilds.find((g) => g.id === arg);
    requireRule(g && !g.closing, 'dealings.guildGone');
    if (op === 'withdraw') {
      g.requests = g.requests.filter((r) => r.id !== id);
      g.invited = g.invited.filter((m) => m !== id);
      return say('dealings.applicationOff');
    }
    requireRule(permitted(h, id, tx.get(g.owner), g.owner, now), 'dealings.cannotContact');
    if (op === 'join') {
      requireRule(g.invited.includes(id), 'dealings.inviteOver');
      return admit(g, id);
    }
    requireRule(
      !g.requests.some((r) => r.id === id) && g.requests.length < 48 && g.members.length < 24,
      'dealings.appliedOrFull',
    );
    contact(h, now);
    g.requests.push(tx.peer(id));
    return say('dealings.applied', { guild: g.name });
  }
  requireRule(mine, 'dealings.noGuild');
  const g = mine,
    me = g.members.find((m) => m.id === id)!,
    target = g.members.find((m) => m.id === arg),
    staff = me.rank >= 2,
    chief = g.owner === id;
  if (chief) g.active = now;
  const helper = () => requireRule(standing(me, now), 'dealings.recruitWaits');
  if (op === 'exhibit') {
    requireRule(tx.here(id) && !g.closing && enabled(h, 'home'), 'dealings.exhibitAtDock');
    const picked = display(h);
    requireRule(picked !== undefined && me.display !== memories[picked][0], 'dealings.exhibitOther');
    // Every change reaches the hero of each member.
    requireRule((me.shown ?? 0) <= now - 600000, 'dealings.exhibitWait');
    shelve(tx, g, () => {
      me.display = memories[picked][0];
      me.shown = now;
    });
    return entry(g, say('dealings.exhibited', { who: who(me), memory: numbered('memory', picked) }), now);
  }
  if (op === 'collect') {
    requireRule(me.display, 'dealings.noExhibit');
    shelve(tx, g, () => delete me.display);
    return say('dealings.exhibitTaken');
  }
  if (op === 'close' || op === 'cancel') {
    requireRule(chief && !g.successor, 'dealings.masterWithoutOffer');
    if (op === 'close') {
      requireRule(!g.closing && arg === g.id, 'dealings.confirmGuild');
      g.closing = now + winding;
    } else {
      requireRule(g.closing, 'dealings.notClosing');
      delete g.closing;
    }
    for (const m of g.members) set(tx, g, m);
    announce(tx, g, say(g.closing ? 'dealings.guildClosing' : 'dealings.guildStays', { guild: g.name }));
    return entry(g, g.closing ? say('dealings.closing') : say('dealings.closingOff'), now);
  }
  if (op === 'leave' || op === 'expel') {
    const out = op === 'leave' ? me : target;
    requireRule(
      out && out.id !== g.owner && (op === 'leave' || (staff && me.rank > out.rank)),
      'dealings.cannotExpel',
    );
    shelve(tx, g, () => (g.members = g.members.filter((m) => m !== out)));
    g.takers = g.takers?.filter((x) => x !== out.id);
    if (g.successor?.id === out.id) delete g.successor;
    if (g.successor?.voters) g.successor.voters = g.successor.voters.filter((x) => x !== out.id);
    delete tx.friends(out.id).guild;
    return entry(g, say(op === 'leave' ? 'dealings.left' : 'dealings.expelled', { who: who(out) }), now);
  }
  requireRule(!g.closing, 'dealings.isClosing');
  if (op === 'invite') {
    requireRule(
      staff && tx.near(arg) && tx.canContact(arg) && !g.invited.includes(arg) && g.invited.length < 48,
      'dealings.cannotInviteHere',
    );
    eligible(arg);
    contact(h, now);
    g.invited.push(arg);
    return entry(g, say('dealings.invited', { who: who(me), target: tx.peer(arg) }), now);
  }
  if (op === 'accept' || op === 'deny') {
    requireRule(staff && g.requests.some((r) => r.id === arg), 'dealings.noApplication');
    if (op === 'accept') {
      requireRule(permitted(h, id, tx.get(arg), arg, now), 'dealings.noContact');
      tx.words.set(arg, joined(say('dealings.admitted', { guild: g.name }), g.greet !== undefined && greeting(g.greet)));
      return admit(g, arg);
    }
    g.requests = g.requests.filter((r) => r.id !== arg);
    return say('dealings.applicationDenied');
  }
  if (op === 'role') {
    const next = Number(value);
    requireRule(staff && target && target.rank < me.rank && /^[012]$/.test(value) && next < me.rank, 'dealings.cannotRank');
    const recruit = !standing(target, now);
    // A new term as deputy must never revive an offer from a previous term, including one saved by an older release.
    if (g.successor?.id === target.id && (target.rank !== 2 || next !== 2)) delete g.successor;
    target.rank = next;
    if (next) delete target.trial;
    else if (!recruit) target.trial = now + trialTime;
    set(tx, g, target);
    tx.words.set(target.id, say('dealings.newRank', { rank: numbered('rank', next) }));
    return entry(g, say('dealings.roleChanged', { who: who(me), target: who(target) }), now);
  }
  if (op === 'notice') {
    requireRule(staff && /^[0-5]$/.test(arg), 'dealings.needsDeputy');
    requireRule(g.message !== +arg, 'dealings.noticeHangs');
    g.message = +arg;
    delete g.takers;
    return entry(g, say('dealings.noticeSet', { who: who(me), notice: numbered('notice', g.message) }), now);
  }
  if (op === 'take' || op === 'drop') {
    const on = !!g.takers?.includes(id);
    if (op === 'take') {
      helper();
      requireRule(arg === String(g.message) && !on, on ? 'dealings.jobHeld' : 'dealings.noticeChanged');
      g.takers = [...(g.takers ?? []), id];
      return say('dealings.jobTaken', { notice: numbered('notice', g.message) });
    }
    requireRule(on, 'dealings.jobNotHeld');
    g.takers = g.takers!.filter((i) => i !== id);
    return say('dealings.jobDropped');
  }
  if (op === 'hours') {
    requireRule(/^(\d|[12]\d|3[01])$/.test(value ?? ''), 'dealings.chooseHours');
    if (arg === 'me') me.hours = +value || undefined;
    else {
      requireRule(arg === 'guild' && chief, 'dealings.masterHours');
      g.hours = +value || undefined;
    }
    return say('dealings.hoursKept');
  }
  if (op === 'greet' || op === 'dye') {
    const list = op === 'greet' ? greetings : dyes;
    requireRule(chief && g.stage > 1, 'dealings.masterAfterFlag');
    requireRule(/^\d$/.test(arg) && +arg < list.length && g[op] !== +arg, 'dealings.chooseOther');
    g[op] = +arg;
    if (op === 'greet') return entry(g, say('dealings.greetingSet', { who: who(me), greeting: greeting(+arg) }), now);
    const dye = numbered('dye', +arg);
    showAll(tx, g, say('dealings.lightChanged', { dye }));
    return entry(g, say('dealings.dyeSet', { who: who(me), dye }), now);
  }
  if (op === 'lamps') {
    const n = g.lights ?? 0,
      price = lightPrices[n];
    requireRule(tx.here(id) && g.stage > 0, 'dealings.lampNeedsHouse');
    requireRule(price, 'dealings.lampsFull');
    requireRule(arg === String(n), 'dealings.lampPriceNew');
    requireRule(h.ash >= price, say('refusals.lacksAsh', { ash: price - h.ash }));
    h.ash -= price;
    g.lights = n + 1;
    const hung = say('dealings.lampHung', { who: who(me), step: g.lights, ash: price });
    showAll(tx, g, say('dealings.lampAdded'));
    return takes(entry(g, hung, now), { ash: price });
  }
  if (op === 'offer' || op === 'elect') {
    const poll = op === 'elect';
    requireRule(
      !g.successor &&
        (poll ? me.rank === 2 && g.active <= now - 30 * day : chief && tx.recent) &&
        target &&
        target.rank === 2,
      'dealings.offerNeedsSignIn',
    );
    g.successor = { id: arg, end: now + (poll ? 7 * day : offering), voters: poll ? [] : undefined };
    return entry(g, say('dealings.proposed', { who: who(me), target: who(target) }), now);
  }
  if (op === 'agree') {
    const a = g.successor;
    requireRule(a && a.end > now, 'dealings.offerGone');
    if (!a.voters) {
      requireRule(id === a.id && tx.recent, 'dealings.offerOther');
      return transfer(tx, g);
    }
    requireRule(!a.voters.includes(id), 'dealings.voted');
    a.voters.push(id);
    return entry(g, say('dealings.agreed', { who: who(me) }), now);
  }
  if (op === 'undo') {
    requireRule(g.successor && (chief || g.successor.id === id), 'dealings.cannotUndo');
    delete g.successor;
    return entry(g, say('dealings.offerOff'), now);
  }
  if (op === 'give') {
    requireRule(tx.here(id) && g.stage < projects.length, 'dealings.giveAtHouse');
    let n = 0;
    if (arg === 'blank') {
      const b = h.journey?.bench;
      requireRule(b && lot(b, 'blank').bound >= 1, 'dealings.needsBoundBlank');
      lot(b, 'blank').bound--;
      n = shares.blank;
    } else if (arg === 'light') {
      requireRule(s.lamps >= 1, 'dealings.needsLight');
      s.lamps--;
      n = shares.light;
    } else if (arg === 'guide') {
      requireRule(s.led, 'dealings.needsNewcomer');
      s.led--;
      n = shares.guide;
    }
    requireRule(n, 'dealings.chooseGift');
    const given = g.members.map((m) => helped(g, m));
    g.members.forEach((m, i) => (m.work = given[i]));
    me.work! += n;
    me.points += n;
    g.points += n;
    gift(g, me, n, now);
    const gave = say('dealings.gave', { who: who(me), n }),
      note = arg === 'blank' ? takes(gave, { blank: 1 }) : gave;
    if (g.points < projectGoal(g.stage)) return note;
    g.points -= projectGoal(g.stage);
    const project = numbered('project', g.stage);
    announce(tx, g, say('dealings.guildWork', { guild: g.name, project }));
    for (const m of g.members) {
      const { earned } = tx.friends(m.id);
      if (m.work && !earned.includes(projects[g.stage])) earned.push(projects[g.stage]);
      m.work = 0;
    }
    // What the last gift had left over already belongs to the next work.
    if (g.points) me.work = g.points;
    g.stage++;
    for (const m of g.members) set(tx, g, m);
    return joined(note, entry(g, say('dealings.workFinished', { project }), now));
  }
  requireRule(false, 'dealings.badGuildOrder');
}
