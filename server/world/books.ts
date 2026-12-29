import pg from 'pg';
import type { Client } from 'pg';
import { goods, type BooksView, type Good, type GoodsRow } from '../../src/world/market.ts';
import { requireRule } from '../../src/world/rules.ts';
import type { Detail } from '../../src/world/say.ts';
import { inflation } from './economy.ts';
import { count, flow, type Bench, type Kind, type Moved } from './goods.ts';
import { ashIn, dayOf, rewarded } from './rewards.ts';
import { DAILY_ASH } from '../../src/tower/rewards.ts';
import type { Exchange } from './exchange';

/** One line for each daily look. Goods and ash are counted from the last line that is `settled`: found in balance,
 * taken as the opening stock, or accepted by the operator. Earlier releases leave the table alone. */
export const booksSchema = `
CREATE TABLE IF NOT EXISTS world_audit(
 id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), ok boolean NOT NULL, settled boolean NOT NULL,
 result jsonb NOT NULL
);`;
export const held = (x: Exchange) =>
  x.sales.reduce((n, s) => n + (s.leader ? s.price : 0), 0) +
  x.deals.reduce((n, d) => n + d.gifts.reduce((k, o) => k + o.fee + o.coins, 0), 0);
function ledger(x: Exchange, available: number) {
  const { issued, fees, refunds = 0 } = x,
    escrow = held(x);
  return { issued, refunds, fees, held: escrow, available, difference: available + escrow + fees - issued - refunds };
}
export type Ledger = ReturnType<typeof ledger>;
const wallets = `coalesce(sum((hero#>>'{journey,wallet,coins}')::bigint),0)`;
/** Reads every character, so never on the connection that saves. */
export async function auditMarket(db: Client, x: Exchange): Promise<Ledger> {
  const {
    rows: [sum],
  } = await db.query(`SELECT ${wallets} AS available FROM world_character`);
  return ledger(x, Number(sum.available));
}
/** How much of one good the ledger says one delivery brought to one fighter. `a` is SQL for the jsonb of a correction.
 * The time leads to the row without reading the whole log. */
export const delivered = (a: string) => `(SELECT coalesce(sum((m->>'n')::int),0) FROM world_hall_log l
 CROSS JOIN LATERAL jsonb_array_elements(l.changes->'moved') m
 WHERE l.at BETWEEN to_timestamp((${a}->>'at')::float8/1000-10) AND to_timestamp((${a}->>'at')::float8/1000+10)
  AND m->>'id'=${a}->>'owner' AND m->>'ref'=${a}->>'ref' AND m->>'good'=${a}->>'good' AND (m->>'n')::int>0)`;

type Step = {
  id: string;
  source: string;
  command: string;
  message: string;
  detail: Partial<Detail> | null;
  ash: number;
  inside: boolean;
  supply: Bench['supply'] | null;
  spent: number;
  pieces: number;
  before: Bench | null;
  taming: boolean;
};
type Entry = { order: string; owner: string | null; good: Good | null; n: number; moved: Moved[] | null };
type Sums = Record<Kind, number>;
const kinds: Kind[] = [...goods, 'stone', 'piece'];
const sums = () => Object.fromEntries(kinds.map((k) => [k, 0])) as Sums;
/** The five lords and the four pieces to pick from, once more and apart from src/world/relics.ts, as in goods.ts. */
const lordList = "'[0,1,2,3,4]'",
  firstList = `'["leaf","cloud","drop","calm"]'`;
const twice = (list: string) =>
  `jsonb_array_length(${list})<>(SELECT count(DISTINCT v) FROM jsonb_array_elements(${list}) v)`;
const alive = "NOT EXISTS (SELECT 1 FROM world_access a WHERE a.owner=c.id AND a.kind='erased')";
/** The last receipt of c that fits. */
const newest = (what: string, also = '') =>
  `(SELECT ${what} FROM world_receipt WHERE character_id=c.id ${also} ORDER BY revision DESC LIMIT 1)`;
/** Where to begin with each fighter who did something since: the last receipt before that, and the last one with a
 * bench. Materialized, because the planner would otherwise ask again for every receipt. */
const walk = (detail: string) => `DECLARE walk NO SCROLL CURSOR FOR
 WITH c AS MATERIALIZED (SELECT c.id,${newest('revision', 'AND at<=$1::timestamptz')} AS ash,
   CASE WHEN c.hero#>'{journey,bench}' IS NOT NULL
    THEN ${newest('revision', "AND at<=$1::timestamptz AND inventory?'items'")} END AS stock
  FROM world_character c WHERE ${alive} AND ${newest('at')}>$1::timestamptz)
 SELECT c.id::text AS id,r.source,r.command,r.message,${detail} AS detail,r.ash,r.at>$1::timestamptz AS inside,
  CASE WHEN r.inventory?'items' THEN r.inventory->'supply' END AS supply,(r.inventory->>'spent')::int AS spent,
  CASE WHEN r.inventory?'items' THEN (SELECT count(*)::int
   FROM jsonb_array_elements((r.inventory->'items')||coalesce(r.inventory->'waiting','[]')) i
   WHERE i->>'id' ~ '^r[0-9]+$') END AS pieces,
  CASE WHEN r.command LIKE 'path:shop:line:%'
   THEN ${newest('inventory', "AND revision<r.revision AND inventory?'items'")} END AS before,
  CASE WHEN r.command='path:pet:deer' AND r.source LIKE 'cmd/%' THEN NOT EXISTS (
    SELECT 1 FROM world_receipt older WHERE older.character_id=c.id AND older.revision<r.revision
      AND older.command='path:pet:deer' AND older.source LIKE 'cmd/%'
  ) ELSE false END AS taming
 FROM c JOIN world_receipt r ON r.character_id=c.id AND r.revision>=coalesce(least(c.ash,c.stock),0)
  AND (r.at>$1::timestamptz OR r.revision IN (c.ash,c.stock)) ORDER BY c.id,r.revision`;
/** Holds each receipt after `since` against the order behind it, so that one which wrote a wrong amount about itself is
 * found. The world saves over one connection, one transaction after the other, so a time divides them exactly. */
async function follow(db: Client, since: string, detail: string, refs?: string[]) {
  const { rows: entries } = await db.query<Entry>(
    `SELECT 'hall/'||coalesce(actor::text,'')||'/'||request AS order,changes#>>'{adjustment,owner}' AS owner,
      changes#>>'{adjustment,good}' AS good,(changes#>>'{adjustment,n}')::int AS n,changes->'moved' AS moved
     FROM world_hall_log WHERE at>$1::timestamptz AND op<>'erase'
      AND (op LIKE 'market:%' OR changes?'previous' OR changes?'moved')`,
    [since],
  );
  const orders = new Map(entries.map((e) => [e.order, e]));
  const t = {
    ...{ receipts: 0, wrong: 0, gained: sums(), used: sums(), traded: sums(), escrow: sums(), off: sums() },
    ash: { gained: 0, used: 0, difference: 0 },
    // An earlier release wrote down no movements. What it did is taken as it is.
    silent: entries.some((e) => !e.moved),
  };
  for (const e of entries) for (const m of e.moved ?? []) if (m.ref !== 'job') t.escrow[m.good] -= m.n;
  let id = '',
    stock: Sums | undefined,
    ash: number | undefined;
  await db.query(walk(detail), [since]);
  for (;;) {
    const { rows } = await db.query<Step>('FETCH 500 FROM walk');
    for (const r of rows) {
      if (r.id !== id) [id, stock, ash] = [r.id, undefined, undefined];
      const { supply } = r;
      const now = supply && {
        ...(Object.fromEntries(goods.map((k) => [k, count({ supply }, k)])) as Record<Good, number>),
        ...{ stone: -r.spent, piece: r.pieces },
      };
      if (r.inside) {
        t.receipts++;
        const want = flow(r.source, r.command, r.message, id, r.before ?? undefined, r.taming, r.detail),
          e = orders.get(r.source);
        const add = (k: Kind, n: number) => (want.goods[k] = (want.goods[k] ?? 0) + n);
        if (e?.good && e.owner === id) add(e.good, e.n);
        // An order that is given back returns what it kept, and that was never in the chest.
        for (const m of e?.moved ?? []) if (m.id === id && m.ref === 'job') add(m.good, m.n);
        for (const [k, n] of Object.entries(want.goods) as [Kind, number][])
          if (n > 0) t.gained[k] += n;
          else t.used[k] -= n;
        for (const m of e?.moved ?? [])
          if (m.id === id && m.ref !== 'job') {
            add(m.good, m.n);
            t.traded[m.good] += m.n;
          }
        if (want.ash > 0) t.ash.gained += want.ash;
        else t.ash.used -= want.ash;
        // The first receipt of all has nothing before it. It tells the opening stock.
        let fits = ash === undefined || r.ash - ash === want.ash;
        if (!fits) t.ash.difference += r.ash - ash! - want.ash;
        if (now && stock)
          for (const k of kinds) {
            const off = now[k] - stock[k] - (want.goods[k] ?? 0);
            if (e && !e.moved) t.traded[k] += off;
            else if (off) {
              t.off[k] += off;
              fits = false;
            }
          }
        if (!fits) {
          t.wrong++;
          if (refs && refs.length < 20) refs.push(id + ' ' + r.source);
        }
      }
      ash = r.ash;
      if (now) stock = now;
    }
    if (rows.length < 500) break;
  }
  await db.query('CLOSE walk');
  return t;
}
type Flows = Awaited<ReturnType<typeof follow>>;
/** Opening stock, what came in, what was used and the stock now, held lots included, for each kind of goods and ash. */
async function balance(db: Client, x: Exchange, before: Record<string, number>, t?: Flows) {
  const {
    rows: [all],
  } = await db.query(`SELECT coalesce(sum((hero->>'ash')::bigint),0) AS ash FROM world_character`);
  const { rows: chests } = await db.query(
    `SELECT key,sum((value->>'free')::int+(value->>'bound')::int) AS n FROM world_character
     CROSS JOIN LATERAL jsonb_each(coalesce(hero#>'{journey,bench,supply}','{}')) GROUP BY key`,
  );
  const lines = [...x.sales, ...x.deals.flatMap((d) => d.gifts.flatMap((o) => o.lines))],
    stock = new Map(chests.map((r) => [r.key as string, Number(r.n)]));
  const row = (closing: number, gained: number, used: number, difference: number): GoodsRow => {
    const opening = closing - difference - gained + used;
    return { opening, gained, used, closing, difference };
  };
  const table = {} as Record<Good, GoodsRow & { held: number }>;
  for (const k of goods) {
    const kept = lines.reduce((n, l) => n + (l.good === k ? l.n : 0), 0),
      closing = (stock.get(k) ?? 0) + kept,
      change = kept - (before[k] ?? 0);
    if (!t) {
      table[k] = { ...row(closing, 0, 0, 0), held: kept };
      continue;
    }
    const lost = t.silent ? 0 : change - t.escrow[k];
    // What is left over between sellers and buyers belongs to fighters who have been erased since.
    const rest = t.traded[k] + change - lost;
    table[k] = {
      ...row(closing, t.gained[k] + Math.max(0, rest), t.used[k] + Math.max(0, -rest), t.off[k] + lost),
      held: kept,
    };
  }
  return { goods: table, ash: row(Number(all.ash), t?.ash.gained ?? 0, t?.ash.used ?? 0, t?.ash.difference ?? 0) };
}

/** The whole look at the books, from one picture of the database. `opening` takes the stock as it is: nobody can
 * account for what lay there before the first daily look. `refs` collects which receipts are wrong. They name fighters,
 * so they are no part of the answer. */
export async function checkWallets(db: Client, { opening = false, refs }: { opening?: boolean; refs?: string[] } = {}) {
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    const {
      rows: [state],
    } = await db.query(
      `SELECT state->'exchange' AS x,to_regclass('world_audit') IS NOT NULL AS daily,
        EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('world_receipt') AND attname='detail') AS coded
       FROM world_hall WHERE slot=1`,
    );
    // A backup may be older than the data beside the sentences.
    const detail = state?.coded ? 'r.detail' : 'NULL::jsonb';
    const x: Exchange = state?.x ?? { issued: 0, fees: 0, sales: [], deals: [] };
    const {
      rows: [sum],
    } = await db.query(`SELECT ${wallets} AS amount,
      count(*) FILTER (WHERE (hero#>>'{journey,wallet,coins}')::bigint<0) AS invalid FROM world_character`);
    const {
      rows: [log],
    } = await db.query(`SELECT count(*) AS broken FROM world_hall_log l
      CROSS JOIN LATERAL jsonb_array_elements(l.changes->'users') u WHERE NOT EXISTS (SELECT 1 FROM world_receipt r
       WHERE r.character_id=(u->>'id')::uuid AND r.revision=(u->>'revision')::bigint
        AND r.source='hall/'||coalesce(l.actor::text,'')||'/'||l.request)`);
    // A correction of goods names no coins. It stands on a delivery of at least as much to the same fighter.
    const {
      rows: [totals],
    } = await db.query(`SELECT coalesce(sum((a->>'amount')::bigint),0) AS refunded,
      coalesce(sum((a->>'n')::int),0) AS corrected,count(*) FILTER (WHERE a->>'proposedBy'=a->>'approvedBy'
       OR a->>'owner' IN (a->>'proposedBy',a->>'approvedBy')
       OR (a?'good' AND ${delivered('a')}<(a->>'n')::int)) AS conflict
      FROM (SELECT changes->'adjustment' AS a FROM world_hall_log WHERE changes?'adjustment') s`);
    const {
      rows: [clock],
    } = await db.query('SELECT now() AS at');
    const { rows: events } = await db.query(`SELECT at,actor,op,changes-'users'-'moved' AS changes FROM world_hall_log
      WHERE at>=now()-interval '28 days'
       AND (op LIKE 'market:%' OR op='erase' OR changes?'sales' OR changes?'adjustment') ORDER BY at,id`);
    const index = inflation(events, clock.at.getTime());
    const {
      rows: [inventory],
    } = await db.query(`WITH items AS (
      SELECT id, item->>'id' AS code FROM world_character CROSS JOIN LATERAL
       jsonb_array_elements(coalesce(hero#>'{journey,bench,items}','[]')
        ||coalesce(hero#>'{journey,bench,waiting}','[]')) item
    ), negative AS (
      SELECT 1 FROM world_character
       CROSS JOIN LATERAL jsonb_each(coalesce(hero#>'{journey,bench,supply}','{}')) material
      WHERE (material.value->>'free')::int<0 OR (material.value->>'bound')::int<0
    ) SELECT (SELECT count(*) FROM (SELECT id,code FROM items GROUP BY id,code HAVING count(*)>1 OR code IS NULL) a)
       AS duplicates,(SELECT count(*) FROM negative) AS invalid`);
    // Every change of pieces, materials or spent stones leaves a receipt with the whole bench, and every receipt says
    // how much ash is left. The hero must still say the same. Whoever has no journey never had a bench to look for.
    const {
      rows: [bench],
    } = await db.query(`SELECT count(*) AS compared, count(*) FILTER (WHERE
      (now->'items',now->'waiting',now->'supply',now->'spent') IS DISTINCT FROM
      (last->'items',last->'waiting',last->'supply',last->'spent')) AS changed
      FROM world_character c CROSS JOIN LATERAL (SELECT c.hero#>'{journey,bench}' AS now,r.inventory AS last
        FROM world_receipt r WHERE r.character_id=c.id AND r.inventory?'items' ORDER BY revision DESC LIMIT 1) b
      WHERE c.hero?'journey' AND ${alive}`);
    // A lord falls once, his soul is taken in once and each deed pays one pick. Nothing of it changes without a receipt.
    const {
      rows: [relics],
    } = await db.query(`SELECT count(*) AS books,
      count(*) FILTER (WHERE NOT (${lordList}::jsonb @> won AND won @> taken AND ${firstList}::jsonb @> own)
       OR ${twice('won')} OR ${twice('taken')} OR ${twice('own')} OR jsonb_array_length(own)>deeds) AS wrong,
      count(*) FILTER (WHERE (won,taken,own) IS DISTINCT FROM (coalesce(last->'won','[]'),coalesce(last->'taken','[]'),
       coalesce(last->'own','[]'))) AS changed
      FROM (SELECT r->'won' AS won,r->'taken' AS taken,r->'own' AS own,
        ((r->>'forest')::int>=200)::int+(quests?'gate')::int+(quests?'kiln')::int+(quests?'palace')::int AS deeds,
        (SELECT inventory->'relics' FROM world_receipt WHERE character_id=id AND inventory?'relics'
         ORDER BY revision DESC LIMIT 1) AS last
       FROM (SELECT c.id,c.hero#>'{journey,relics}' AS r,c.hero->'quests' AS quests FROM world_character c
        WHERE c.hero#>'{journey,relics}' IS NOT NULL AND ${alive}) h) b`);
    // The Tower and the arena bring nobody more than the day allows.
    const {
      rows: [rewards],
    } = await db.query(`SELECT coalesce(sum(ash),0) AS ash,count(*) FILTER (WHERE ash>${DAILY_ASH}) AS rich FROM
      (SELECT sum(${ashIn('r', detail)}) AS ash FROM world_receipt r WHERE ${rewarded('r')} GROUP BY r.character_id,${dayOf('r')}) d`);
    const {
      rows: [latest],
    } = await db.query(`SELECT count(*) FILTER (WHERE r.ash<>(c.hero->>'ash')::int) AS changed,max(r.at)::text AS at
      FROM world_character c CROSS JOIN LATERAL
      (SELECT ash,at FROM world_receipt WHERE character_id=c.id ORDER BY revision DESC LIMIT 1) r WHERE ${alive}`);
    const {
      rows: [last],
    } = state?.daily
      ? await db.query(
          `SELECT result->>'until' AS until,result->'goods' AS goods FROM world_audit WHERE settled
           ORDER BY id DESC LIMIT 1`,
        )
      : { rows: [] };
    const since: string = last?.until ?? '-infinity',
      before = Object.fromEntries(goods.map((k) => [k, last?.goods?.[k]?.held ?? 0]));
    const {
      rows: [mark],
    } = await db.query('SELECT greatest(max(at),$1::timestamptz,$2::timestamptz)::text AS until FROM world_hall_log', [
      latest.at,
      since,
    ]);
    const t = opening || !state?.daily ? undefined : await follow(db, since, detail, refs),
      stock = await balance(db, x, before, t),
      coins = ledger(x, Number(sum.amount));
    /** Whether the next look may start from here. */
    const even = !t?.wrong && !goods.some((k) => stock.goods[k].difference);
    const unbalanced =
      !Number.isSafeInteger(coins.difference) ||
      coins.difference !== 0 ||
      Number(totals.refunded) !== coins.refunds ||
      Number(totals.conflict) > 0 ||
      Number(inventory.duplicates) > 0 ||
      Number(inventory.invalid) > 0 ||
      Number(bench.changed) > 0 ||
      Number(latest.changed) > 0 ||
      Number(relics.wrong) > 0 ||
      Number(relics.changed) > 0 ||
      Number(rewards.rich) > 0 ||
      Number(log.broken) > 0 ||
      Number(sum.invalid) > 0 ||
      !even;
    return {
      ...coins,
      bookedRefunds: Number(totals.refunded),
      correctedGoods: Number(totals.corrected),
      conflicts: Number(totals.conflict),
      duplicateItems: Number(inventory.duplicates),
      negativeMaterials: Number(inventory.invalid),
      benches: Number(bench.compared),
      unexplainedStock: Number(bench.changed),
      unexplainedAsh: Number(latest.changed),
      relicBooks: Number(relics.books),
      wrongRelics: Number(relics.wrong),
      unexplainedRelics: Number(relics.changed),
      rewardAsh: Number(rewards.ash),
      richDays: Number(rewards.rich),
      index,
      negative: Number(sum.invalid),
      missing: Number(log.broken),
      since: t && since !== '-infinity' ? since : null,
      until: mark.until as string,
      receipts: t?.receipts ?? 0,
      wrongReceipts: t?.wrong ?? 0,
      ...stock,
      even,
      unbalanced,
    };
  } finally {
    await db.query('ROLLBACK');
  }
}
export type Audit = Awaited<ReturnType<typeof checkWallets>>;

type Read = <T>(job: (db: Client) => Promise<T>) => Promise<T>;
/** Reads on a connection of its own that lives only as long as the job, so that nothing which saves waits for it. */
export class Reader {
  /** How to stop each job that still reads. One promise for all of them would keep every answer until the end. */
  private readonly running = new Set<(e: Error) => void>();
  private readonly url: string;
  private readonly wait: number;
  closed = false;
  constructor(url: string, wait = 60000) {
    this.url = url;
    this.wait = wait;
  }
  readonly read: Read = async (job) => {
    if (this.closed) throw Error('Closed');
    let stop!: (e: Error) => void;
    const stopped = new Promise<never>((_, reject) => (stop = reject));
    const db = new pg.Client({
      connectionString: this.url,
      connectionTimeoutMillis: 5000,
      statement_timeout: this.wait,
      // The database cannot tell about its own limit over a connection that has gone silent.
      query_timeout: 1.1 * this.wait,
      application_name: 'world-books',
    });
    // The query that runs on a lost connection fails as well, and that one is told.
    db.on('error', () => {});
    this.running.add(stop);
    try {
      const ready = db.connect().then(() => db.query('SET jit=off; SET default_transaction_read_only=on'));
      return await Promise.race([stopped, ready.then(() => job(db))]);
    } finally {
      this.running.delete(stop);
      const end = db.end().catch(() => {});
      if (!this.closed) await end;
    }
  };
  /** Leaves what still reads, because a pod that ends does not wait for it. */
  close() {
    this.closed = true;
    for (const stop of this.running) stop(Error('Closed'));
  }
}
const minute = 60000,
  day = 1440 * minute;
type Look = { ok: boolean; result: Audit };
type Kept = Look & { id: number; at: number };
/** Writes one daily look down and says under which number. */
export type Keep = (row: Look & { settled: boolean; refs: string[] }) => Promise<{ id: number; at: number }>;
/** Everybody who asks about the coins gets the last answer: orders at the market, support and the operator. The sum
 * behind it reads every character, so it runs beside the world, at most once a minute, and rarer where it takes long.
 * Each order still has to balance on its own in verifyMarket. */
export class Books {
  coins?: Ledger & { at: number };
  report?: BooksView;
  private due = -Infinity;
  private daily = Infinity;
  private looking?: Promise<void>;
  private counting?: Promise<void>;
  private readonly read: Read;
  constructor(read: Read) {
    this.read = read;
  }
  /** A difference is looked at again after a few seconds, so trade opens soon after it has been put right. */
  look(now = Date.now()) {
    return (this.looking ??= this.sum(now).finally(() => (this.looking = undefined)));
  }
  private async sum(now: number) {
    const start = performance.now();
    try {
      const x = await this.read(async (db) => {
        const {
          rows: [row],
        } = await db.query(`SELECT (SELECT state->'exchange' FROM world_hall WHERE slot=1) AS x,${wallets} AS available
          FROM world_character`);
        return ledger(row.x ?? { issued: 0, fees: 0, sales: [], deals: [] }, Number(row.available));
      });
      const pause = Math.min(5 * minute, Math.max(minute, 200 * (performance.now() - start)));
      this.coins = { ...x, at: now };
      this.due = now + (x.difference ? 5000 : pause);
    } catch {
      this.due = now + 5000;
    }
  }
  /** Nothing new is agreed while the books differ, or while nobody could look at them for a time. */
  check(now = Date.now()) {
    if (now >= this.due) void this.look(now);
    requireRule(
      this.coins && !this.coins.difference && now - this.coins.at < 10 * minute,
      'Sổ đồng đang đối soát · Ngừng lệnh mới',
    );
  }
  /** Takes up the last daily look, which another process may have had. One in balance counts for a day. */
  resume(last: Kept | undefined, now = Date.now()) {
    if (last) this.report = seen(last);
    this.daily = Math.max(now + minute, last?.ok ? last.at + day : 0);
  }
  /** Called with every sweep. `market` says whether anybody can trade. */
  tend(market: boolean, keep: Keep, now = Date.now()) {
    if (market && now >= this.due) void this.look(now);
    if (now >= this.daily) void this.reconcile(keep, now);
  }
  reconcile(keep: Keep, now = Date.now()) {
    return (this.counting ??= this.count(keep, now).finally(() => (this.counting = undefined)));
  }
  /** The same look as scripts/verify/world-audit.mjs. The first of all takes the stock as it is. */
  private async count(keep: Keep, now: number) {
    const refs: string[] = [],
      start = performance.now();
    try {
      const result = await this.read((db) => checkWallets(db, { opening: !this.report, refs }));
      const ok = !result.unbalanced,
        kept = await keep({ ok, settled: result.even, result, refs });
      this.report = seen({ ...kept, ok, result });
      this.daily = now + day;
      const ms = Math.round(performance.now() - start),
        off = Object.fromEntries(Object.entries(this.report.goods).filter(([, r]) => r.difference));
      if (ok) console.log('World books balanced', JSON.stringify({ id: kept.id, receipts: result.receipts, ms }));
      else console.warn('ALERT World books differ', JSON.stringify({ ...this.report, goods: off, ms }));
    } catch (e) {
      this.daily = now + 60 * minute;
      console.warn('World books not checked', e instanceof Error ? e.message : 'database');
    }
  }
  /** For the operator. It never makes the pod unhealthy, because a restart mends no books. */
  health(now = Date.now()) {
    const r = this.report;
    return { ok: r?.ok ?? null, at: r ? new Date(r.at).toISOString() : null, late: !!r && now - r.at > 2 * day };
  }
  async settled() {
    await Promise.all([this.looking, this.counting]);
  }
}
function seen({ id, at, ok, result }: Kept): BooksView {
  const { difference, wrongReceipts, unexplainedStock, unexplainedAsh, goods, ash } = result;
  const others = [
    ...(['negative', 'missing', 'conflicts', 'duplicateItems', 'negativeMaterials'] as const),
    ...(['wrongRelics', 'unexplainedRelics', 'richDays'] as const),
  ];
  // A look from an earlier release says nothing about what came later.
  const other = others.reduce((n, k) => n + (result[k] ?? 0), result.bookedRefunds === result.refunds ? 0 : 1);
  return { id, at, ok, difference, wrongReceipts, unexplainedStock, unexplainedAsh, goods, ash, other };
}
