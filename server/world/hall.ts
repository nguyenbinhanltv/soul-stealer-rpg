import {
  exchange,
  marketScope,
  maintainMarket,
  marketView,
  balance,
  verifyMarket,
  type Books,
  type Exchange,
  type Presence,
} from './exchange';
import { createHash, randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import {
  blocked,
  reachable,
  social,
  type Guild,
  type GuildListing,
  type HallView,
  type Report,
} from '../../src/world/community';
import { signed } from '../../src/world/versus';
import { requireRule, type Hero } from '../../src/world/build';
import { bare, listed, say, textOf, readSaid, type PlainCode, type Said, type Saying } from '../../src/world/say';
import { lately, settling } from './accounts';
import { teach, retract } from './teaching';
import { reviewFee, verifyAdjustment } from './reviews';
import type { Moved } from './goods';
import type { Charge, Adjustment, Correction } from '../../src/world/market';
import { scheduled, warAction, expireWars } from './lanternWars';
import { guildAction, maintainGuilds, toldOf } from './guilds';
import { cut, firstLook, guildRows, plain, type Look } from '../../src/world/pages';

export const hallSchema = `
CREATE TABLE IF NOT EXISTS world_match(id uuid PRIMARY KEY,detail jsonb NOT NULL,at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS world_hall(slot integer PRIMARY KEY CHECK(slot=1),state jsonb NOT NULL);
INSERT INTO world_hall VALUES(1,'{"guilds":[],"cases":[]}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS world_hall_log(
 id bigserial PRIMARY KEY, actor uuid REFERENCES world_character(id),request text NOT NULL,op text NOT NULL,
 result text NOT NULL, at timestamptz NOT NULL DEFAULT now(), changes jsonb NOT NULL, UNIQUE(actor,request)
);
CREATE INDEX IF NOT EXISTS world_hall_time ON world_hall_log(at);
CREATE UNIQUE INDEX IF NOT EXISTS world_one_refund ON world_hall_log((changes#>>'{adjustment,id}')) WHERE changes?'adjustment';
-- A hero carries what everybody may see of the guild. An older version changes the guild without them.
UPDATE world_character c SET hero=jsonb_set(c.hero,'{journey,friends,guild}',seen.v)
FROM world_hall h, jsonb_array_elements(h.state->'guilds') g, jsonb_array_elements(g->'members') m,
 LATERAL (SELECT (o.hero#>'{journey,friends,guild}')-'{closing,trial,lights,dye,shown}'::text[]||
  jsonb_strip_nulls(jsonb_build_object('crest',g->'crest','stage',g->'stage','closing',g->'closing','trial',m->'trial',
   'lights',g->'lights','dye',g->'dye',
   'shown',(SELECT jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'what',e.what)
    ORDER BY e.at DESC,e.n) FROM (SELECT x->'id' AS id,x->'name' AS name,x->'display' AS what,n,
     coalesce((x->>'shown')::numeric,0) AS at FROM jsonb_array_elements(g->'members') WITH ORDINALITY AS a(x,n)
     WHERE x->>'display'<>'' ORDER BY at DESC,n LIMIT 3) e))) AS v
  FROM world_character o WHERE o.id=(m->>'id')::uuid) seen
WHERE c.id=(m->>'id')::uuid AND c.hero#>>'{journey,friends,guild,id}'=g->>'id'
 AND c.hero#>'{journey,friends,guild}' IS DISTINCT FROM seen.v;
`;
export type Context = {
  look?: Look;
  close?: string[];
  live?: Presence;
  dock: string[];
  near: string[];
  /** Everybody in the region. Only guild mates are ever told who of them is here. */
  about?: string[];
  /** Who is in a match now, for the sweep. */
  fighting?: string[];
  device?: string;
};
export type HallData = {
  wars?: import('../../src/world/versus').Banner[];
  exchange?: Exchange;
  guilds: Guild[];
  cases: Report[];
};
export type Person = {
  id: string;
  hero: Hero;
  linked_at?: number;
  seen?: number;
  recent?: boolean;
  /** A recovery code has just given this account to somebody, and that can still be undone. */
  unsettled?: boolean;
  inherited?: number;
  leaving?: boolean;
};
export type HallRequest = Context & { id: string; key: string; cmd: string; version: number };
const hour = 3600000;
/** What somebody may still order while somebody else can have their account back. None of it gives anything away, decides
 * for a guild or loses what only others can give again. A new order is closed until it stands here. Those of the market
 * are not in the list, because the market has a lock of its own that starts with the same moment. */
const staysOpen = new Set([
  // One's own peace, and a call for help. A block can be lifted, and the lesson that ends with it shared again.
  ...['safe:quiet', 'safe:shade', 'safe:mute', 'safe:unmute', 'safe:block', 'safe:unblock', 'safe:report'],
  ...['review:claim', 'review:missing'],
  // A lesson is a copy. Whoever teaches it still has it.
  ...['teach:invite', 'teach:accept', 'teach:reply', 'teach:remove'],
  // A place for oneself, until the match begins. Appointments bind the guild.
  ...['war:sign', 'war:sub', 'war:withdraw'],
  // A promise for oneself, a copy on the shelf, and the way back from what somebody has begun.
  ...['guild:take', 'guild:drop', 'guild:hours:me', 'guild:exhibit', 'guild:collect', 'guild:cancel', 'guild:undo'],
]);
const nameOf = (cmd: string) => cmd.split(':', /^guild:hours:/.test(cmd) ? 3 : 2).join(':');
const staffIds = () =>
  new Set(
    (process.env.WORLD_SUPPORT_IDS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
/** Tells support that two reports have the same author, without the code other players see beside a name. */
const author = (id: string) => createHash('sha256').update('report/' + id).digest('hex').slice(0, 6);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const newHall = (): HallData => ({ guilds: [], cases: [] });
export class Hall {
  readonly id: string;
  readonly staff: boolean;
  readonly consumed: Record<string, number> = {};
  readonly sales: import('./economy').Activity[] = [];
  readonly charges: Charge[] = [];
  /** What to tell somebody else whose hero this order changes. */
  readonly words = new Map<string, Said>();
  /** Every lot that an order of the market takes out of a chest or puts into one. */
  readonly moved: Moved[] = [];
  adjustment?: Adjustment | Correction;
  readonly recent: boolean;
  readonly unsettled: boolean;
  constructor(
    public data: HallData,
    readonly people: Map<string, Person>,
    readonly req: HallRequest,
    readonly now: number,
  ) {
    this.id = req.id;
    this.unsettled = !!people.get(req.id)?.unsettled;
    this.recent = !!people.get(req.id)?.recent && !this.unsettled;
    this.staff = staffIds().has(req.id) && this.recent;
  }
  get(id: string) {
    const h = this.people.get(id)?.hero;
    requireRule(h, 'gate.unknownFighter');
    return h;
  }
  friends(id: string) {
    const s = social(this.get(id));
    requireRule(s, 'dealings.hallClosed');
    return s;
  }
  peer(id: string) {
    return { id, name: this.get(id).name };
  }
  here(id: string) {
    return this.req.dock.includes(id);
  }
  near(id: string) {
    return id !== this.id && this.req.near.includes(id);
  }
  guild(id: string) {
    return this.data.guilds.find((g) => g.members.some((m) => m.id === id));
  }
  canContact(id: string) {
    return reachable(this.get(this.id), this.id, this.get(id), id, this.now);
  }
  view(): HallView {
    const id = this.id,
      me = this.get(id),
      g = this.guild(id),
      rank = g?.members.find((m) => m.id === id)?.rank ?? 0;
    const look = this.req.look ?? firstLook,
      find = plain(look.find);
    const listing = (a: Guild): GuildListing => ({
      id: a.id,
      name: a.name,
      crest: a.crest,
      count: a.members.length,
      closed: !!a.closing,
      asked: a.requests.some((r) => r.id === id),
      invited: a.invited.includes(id),
      hours: a.hours,
      greet: a.greet,
    });
    const directory = cut(
      this.data.guilds
        .filter((a) => !find || plain(a.name).includes(find))
        .map(listing)
        .sort(
          (a, b) =>
            Number(b.invited) - Number(a.invited) ||
            Number(b.asked) - Number(a.asked) ||
            a.name.localeCompare(b.name, 'vi') ||
            a.id.localeCompare(b.id),
        ),
      look.guilds,
      guildRows,
    );
    // Nobody learns here that they were reported themselves. A question about one's own fee stays visible.
    const open = this.staff ? this.data.cases.filter((c) => c.review || c.parcel || c.target.id !== id) : [];
    const guild = g
      ? { ...g, requests: rank >= 2 ? g.requests : [], invited: rank >= 2 ? g.invited : [], told: undefined }
      : undefined;
    return {
      at: this.now,
      war: g ? scheduled(this.data, g.id) : undefined,
      market: marketView(this),
      staff: this.staff,
      guild,
      told: g && toldOf(g).map((said) => said ?? null),
      cases: this.staff
        ? open.slice(0, 40).map((c) => ({ ...c, from: c.from === id ? id : author(c.from) }))
        : undefined,
      later: Math.max(0, open.length - 40) || undefined,
      linkedAt: this.people.get(id)?.linked_at,
      near: this.req.near
        .filter((i) => i !== id && this.people.has(i) && !blocked(me, id, this.get(i), i))
        .map((i) => {
          const theirs = social(this.get(i))?.quiet ? undefined : this.guild(i);
          return { ...this.peer(i), guild: theirs && theirs !== g ? listing(theirs) : undefined };
        }),
      mates: g?.members
        .map((m) => m.id)
        .filter((i) => i !== id && this.req.about?.includes(i) && this.people.has(i) && this.canContact(i)),
      directory: directory.rows,
      guildPage: directory.at,
      look,
    };
  }
  private privacy(cmd: string): Saying {
    const { id, data, now } = this,
      s = this.friends(id);
    const [op, who, v, ref] = cmd.split(':');
    if (op === 'quiet') {
      s.quiet = !s.quiet;
      return say(s.quiet ? 'dealings.invitesClosed' : 'dealings.invitesOpen');
    }
    if (op === 'shade') {
      if (s.shade) delete s.shade;
      else s.shade = true;
      return say(s.shade ? 'dealings.shadowNamed' : 'dealings.shadowNameless');
    }
    if (op === 'unblock') {
      s.blocks = s.blocks.filter((p) => p.id !== who);
      return say('dealings.unblocked');
    }
    if (op === 'unmute') {
      s.muted = s.muted.filter((i) => i !== who);
      return say('dealings.unmuted');
    }
    if (op === 'resolve' || op === 'restrict' || op === 'restore') {
      requireRule(this.staff, 'dealings.needsSupport');
      const report = data.cases.find((c) => c.id === who);
      requireRule(report && !report.review && !report.parcel, 'dealings.caseGone');
      requireRule(report.target.id !== id && report.from !== id, 'dealings.caseOther');
      if (op !== 'resolve') {
        const held = op === 'restrict' ? now + 24 * hour : undefined;
        this.friends(report.target.id).restricted = held;
        for (const c of data.cases) if (!c.review && !c.parcel && c.target.id === report.target.id) c.held = held;
        this.words.set(
          report.target.id,
          say(held ? 'dealings.restricted' : 'dealings.restored'),
        );
      }
      if (op === 'restrict') return say('dealings.restrictedCase', { ref: who.slice(0, 8) });
      data.cases = data.cases.filter((c) => c !== report);
      return say('dealings.caseClosed', { ref: who.slice(0, 8) });
    }
    const fought = (this.get(id).journey?.record?.last ?? []).filter(
      (m) => m.opponent.id === who || m.others?.some((o) => o.id === who),
    );
    requireRule(
      id !== who &&
        (this.near(who) ||
          this.get(id).journey?.school?.sent?.peer.id === who ||
          this.get(id).journey?.school?.received?.peer.id === who ||
          fought.length > 0 ||
          this.guild(id)?.members.some((m) => m.id === who) ||
          s.blocks.some((b) => b.id === who)),
      'dealings.chooseNear',
    );
    if (op === 'report') {
      s.reported = s.reported.filter((t) => t > now - hour);
      requireRule(/^[0-3]$/.test(v) && s.reported.length < 5, 'dealings.fiveReports');
      const report = {
        id: randomUUID(),
        at: now,
        from: id,
        target: this.peer(who),
        reason: +v,
        // Only the start of a match id fits into the command. Support gets the whole one if it is one of theirs.
        ref:
          ref && /^[a-z0-9-]{1,22}$/i.test(ref) ? (fought.find((m) => m.id.startsWith(ref))?.id ?? ref) : undefined,
        held: social(this.get(who))?.restricted,
      };
      data.cases.push(report);
      s.reported.push(now);
      return say('dealings.reported', { ref: report.id.slice(0, 8), complaint: say(`dealings.complaint${v}` as PlainCode) });
    }
    if (op === 'block') {
      requireRule(!s.blocks.some((p) => p.id === who) && s.blocks.length < 128, 'dealings.blockedOrFull');
      s.blocks.push(this.peer(who));
      retract(this, id, who);
      for (const g of data.guilds) {
        if (g.owner === id) g.requests = g.requests.filter((p) => p.id !== who);
        if (g.owner === who) g.invited = g.invited.filter((i) => i !== id);
      }
      return say('dealings.blocked');
    }
    if (op === 'mute') {
      requireRule(!s.muted.includes(who) && s.muted.length < 128, 'dealings.muted');
      s.muted.push(who);
      return say('dealings.muted');
    }
    requireRule(false, 'dealings.noSuchDeed');
  }
  perform(): Said {
    const {
      id,
      req: { cmd },
      now,
    } = this;
    if (cmd === 'sweep') {
      expireWars(this);
      maintainGuilds(this);
      maintainMarket(this);
      return [];
    }
    const h = this.get(id),
      s = this.friends(id);
    requireRule(h.journey?.active, 'dealings.featureClosed');
    if (cmd === 'read') return [];
    requireRule(!this.unsettled || cmd.startsWith('market:') || staysOpen.has(nameOf(cmd)), settling);
    if (cmd.startsWith('review:')) return reviewFee(this, cmd.slice(7), staffIds());
    if (cmd.startsWith('market:')) return exchange(this, cmd.slice(7));
    if (cmd.startsWith('safe:')) return this.privacy(cmd.slice(5));
    if (cmd.startsWith('teach:remove:')) return teach(this, cmd.slice(6));
    requireRule((s.restricted ?? 0) <= now, 'dealings.contactLocked');
    if (cmd.startsWith('teach:')) return teach(this, cmd.slice(6));
    if (cmd.startsWith('war:')) return warAction(this, cmd.slice(4));
    if (cmd.startsWith('guild:')) return guildAction(this, cmd.slice(6));
    requireRule(false, 'dealings.noSuchDeed');
  }
}
export function scope(data: HallData, req: HallRequest, now: number) {
  const ids = new Set([req.id, ...req.near, ...(req.close ?? [])]);
  for (const arg of req.cmd.split(':')) if (uuid.test(arg)) ids.add(arg);
  marketScope(data.exchange, req, now, ids);
  if (req.cmd === 'sweep' || req.cmd.startsWith('war:'))
    for (const w of data.wars ?? [])
      if (req.cmd === 'sweep' || ids.has(w.id)) {
        for (const id of signed(w)) ids.add(id);
      }
  for (const g of data.guilds)
    if (
      g.members.some((m) => m.id === req.id) ||
      ids.has(g.id) ||
      (req.cmd === 'sweep' && ((g.closing ?? Infinity) <= now || (g.successor?.end ?? Infinity) <= now))
    ) {
      for (const m of g.members) ids.add(m.id);
    }
  for (const c of data.cases) if (ids.has(c.id)) ids.add(c.target.id);
  return [...ids].filter((id) => uuid.test(id));
}
export type Change = { id: string; hero: Hero; version: number; said: Said };
/** The world itself orders this, and nobody is told. */
const upkeep = 'Ghi hạn nhà đèn';
export async function transact(
  db: Client,
  req: HallRequest,
  prepare: (id: string, h: Hero, inherited?: number) => Hero,
  books: Books,
) {
  const { id, key, cmd } = req;
  const system = cmd === 'sweep' && !id;
  requireRule(cmd !== 'sweep' || system, 'dealings.badOrder');
  const {
    rows: [row],
  } = await db.query(
    'SELECT state,(extract(epoch FROM clock_timestamp())*1000)::float8 AS ms FROM world_hall WHERE slot=1 FOR UPDATE',
  );
  const now = Math.floor(row.ms);
  const data: HallData = row.state;
  const original = JSON.stringify(data);
  const changed: Change[] = [];
  const ids = scope(data, req, now);
  const { rows } = await db.query<Person>(
    `SELECT c.id,c.hero,s.xp AS inherited,c.erase_at IS NOT NULL AS leaving,
  (EXTRACT(epoch FROM i.created)*1000)::float8 AS linked_at,
  (SELECT (EXTRACT(epoch FROM MAX(d.seen))*1000)::float8 FROM world_device d WHERE d.owner=c.id) AS seen,
  EXISTS (SELECT 1 FROM world_device d WHERE d.owner=c.id AND d.id=$2 AND d.created>now()-interval '10 minutes' AND d.expires>now()) AS recent,
  EXISTS (SELECT 1 FROM world_account a WHERE a.fighter=c.id AND ${lately('a')}) AS unsettled
  FROM world_character c LEFT JOIN world_identity i ON i.owner=c.id LEFT JOIN world_realm_start s ON s.id=c.id
  WHERE c.id=ANY($1::uuid[]) ORDER BY c.id FOR UPDATE OF c`,
    [ids, req.device ?? null],
  );
  const people = new Map(rows.map((p) => [p.id, { ...p, hero: prepare(p.id, p.hero, p.inherited) }]));
  for (const g of data.guilds) g.active = Math.max(g.active, people.get(g.owner)?.seen ?? 0);
  const tx = new Hall(data, people, req, now);
  const before = new Map([...people].map(([i, p]) => [i, JSON.stringify(p.hero)]));
  const prior =
    !system && cmd !== 'read'
      ? (await db.query("SELECT op,result,changes->'said' AS said FROM world_hall_log WHERE actor=$1 AND request=$2", [id, key])).rows[0]
      : null;
  if (prior) {
    requireRule(prior.op === cmd, 'dealings.requestUsed');
    return { changed, view: tx.view(), message: String(prior.result), said: readSaid(prior.said), wars: data.wars };
  }
  if (!system && cmd !== 'read') requireRule(tx.get(id).version === req.version, 'dealings.hallMoved');
  // A command that was on its way when they asked to be erased.
  requireRule(system || cmd === 'read' || !people.get(id)?.leaving, 'gate.leaving');
  const market = cmd.startsWith('review:accept:') || cmd.startsWith('market:') || (system && !!data.exchange);
  const balances = market ? balance(tx) : undefined;
  const previous = market ? { fees: data.exchange?.fees ?? 0, issued: data.exchange?.issued ?? 0 } : undefined;
  if (!system && market && !['market:cancel:', 'market:trade:cancel:', 'market:drop'].some((v) => cmd.startsWith(v)))
    books.check();
  const open = [...data.cases];
  const said = tx.perform(),
    told = listed(said).map(bare),
    message = system ? upkeep : textOf(said);
  if (tx.adjustment) await verifyAdjustment(db, tx.adjustment);
  if (balances) verifyMarket(tx, balances);
  if (cmd !== 'read') {
    for (const [who, p] of people)
      if (who === id || JSON.stringify(p.hero) !== before.get(who))
        changed.push({
          id: who,
          hero: p.hero,
          version: p.hero.version,
          said: who === id ? said : (tx.words.get(who) ?? say('dealings.bookChanged')),
        });
    const board = JSON.stringify(data);
    if (board !== original) await db.query('UPDATE world_hall SET state=$1 WHERE slot=1', [board]);
    if (changed.length || board !== original)
      await db.query('INSERT INTO world_hall_log(actor,request,op,result,changes) VALUES ($1,$2,$3,$4,$5)', [
        id || null,
        key,
        cmd,
        message,
        JSON.stringify({
          users: changed.map((c) => ({
            id: c.id,
            revision: c.version + 1,
            before: market ? JSON.parse(before.get(c.id)!).journey?.wallet?.coins : undefined,
            after: market ? c.hero.journey?.wallet?.coins : undefined,
          })),
          previous,
          charges: tx.charges.length ? tx.charges : undefined,
          sales: tx.sales.length ? tx.sales : undefined,
          moved: market ? tx.moved : undefined,
          adjustment: tx.adjustment,
          said: system || !told.length ? undefined : told,
          closed: open.find((c) => !data.cases.includes(c)),
          issued: market ? data.exchange?.issued : undefined,
          fees: market ? data.exchange?.fees : undefined,
        }),
      ]);
  }
  const view = system ? undefined : tx.view();
  if (view?.market && view.staff && cmd === 'read')
    Object.assign(view.market, { audit: books.coins, books: books.report });
  return { changed, view, message, said: told, wars: data.wars };
}
