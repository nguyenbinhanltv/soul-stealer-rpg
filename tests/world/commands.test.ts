import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { settling } from '../../server/world/accounts';
import { Hall, newHall, type Person } from '../../server/world/hall';
import { freshHero } from '../../src/world/build';
import { social } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { add } from '../../src/world/workshop';
import { household, lodge, take } from './household';
import { say } from '../../src/world/say';
import { spoken } from './spoken';

const locked = spoken(say(settling));
/** For three days after an account changed hands, whoever has it may not be the owner. Everything a fighter can order is
 * sorted here by one question: can it carry something to somebody else, or lose something that the owner cannot get
 * again alone? The words come out of the sources, so a new order fails the first test until it has a place and a reason.
 */
type Sorted = { open?: Record<string, string>; closed?: Record<string, string>; staff?: string[] };
const own = 'moves, fights or shows only this fighter',
  self = 'changes only this hero: the function gets nobody else';
const all = (reason: string, ...words: string[]) => Object.fromEntries(words.map((w) => [w, reason]));
/** File, where the function starts, and what the order is called in there. */
const sorted: [file: string, from: string, name: string, Sorted][] = [
  [
    'server/world/guilds.ts',
    'export function guildAction(',
    'op',
    {
      open: {
        take: 'a promise for oneself, taken back with drop',
        drop: 'the same the other way round',
        'hours:me': 'a note about oneself',
        exhibit: 'hangs up a copy. The memory stays at home, and collect takes the copy down',
        collect: 'takes that copy down, exhibit hangs it up again',
        cancel: 'ends the closing of the guild. The other way is closed, so this can only keep things',
        undo: 'takes back the hand-over of the guild, and the chief can offer it again',
      },
      closed: {
        create: 'throws away every other request and invitation. The only way out is to close it, which is closed too',
        apply: 'an answer makes a member at any moment, and that throws away every other request and invitation',
        join: 'throws away every other request and invitation, and only leaving undoes it',
        withdraw: 'throws away an invitation as well, which only the guild can give again',
        leave: 'the rank, the points and the time in the guild are gone for good',
        expel: 'the same for somebody else',
        close: 'the end of the guild',
        offer: 'gives the guild away',
        elect: 'the same by a vote',
        agree: 'takes a guild over, or votes on it for good',
        role: 'gives power over the guild to somebody else',
        invite: 'lets somebody in, in the name of the guild',
        accept: 'the same at once',
        deny: 'turns somebody away, and only they can ask again',
        notice: 'throws away what the others have promised for the last one',
        'hours:guild': 'speaks for the guild',
        greet: 'speaks for the guild',
        dye: 'changes what every member wears',
        lamps: 'spends up to all the ash of the fighter on the guild',
        give: 'gives goods to the guild that never come back',
      },
    },
  ],
  [
    'server/world/lanternWars.ts',
    'export function warAction(',
    'op',
    {
      open: {
        sign: 'a place for oneself, given back with withdraw',
        sub: 'the same as a substitute',
        withdraw: 'the same the other way round',
      },
      closed: {
        invite: 'binds two guilds, and nobody can leave or close them meanwhile',
        accept: 'the same',
        cancel: 'ends what two guilds have agreed on',
      },
    },
  ],
  [
    'server/world/teaching.ts',
    'export function teach(',
    'op',
    {
      open: {
        invite: 'a lesson is a copy. The teacher still has it',
        accept: 'a copy for oneself',
        reply: 'a copy of the own time',
        remove: 'ends the sharing. Who solved it keeps the answer, and it can be shared again',
      },
    },
  ],
  [
    'server/world/hall.ts',
    '  private privacy(',
    'op',
    {
      open: {
        ...all('about whom one hears, and it can be changed back', 'quiet', 'mute', 'unmute', 'unblock'),
        shade: 'whether the own shadow in the arena carries the own name, and it can be changed back',
        block: 'peace from somebody comes first. It ends the lesson the two share, which can be shared again after unblock',
        report: 'a call for help. Support decides',
      },
      staff: ['resolve', 'restrict', 'restore'],
    },
  ],
  [
    'server/world/reviews.ts',
    'export function reviewFee(',
    'op',
    {
      open: all('a question to support about the own fee or parcel', 'claim', 'missing'),
      staff: ['offer', 'accept', 'reject'],
    },
  ],
  ['server/world/parcels.ts', 'export function reviewParcel(', 'op', { staff: ['offer', 'accept', 'reject'] }],
  [
    'server/world/exchange.ts',
    'export function exchange(',
    'op',
    {
      open: {
        cancel: 'the goods come back to the fighter, unless somebody has bid already',
        drop: 'the same for the goods of an order',
      },
      closed: {
        trade: 'hands goods over, see below',
        ...all('sells or buys', 'sell', 'buy'),
        ...all('goods for coins', 'order', 'deliver'),
        ...all('coins for a look', 'style', 'show', 'hide'),
      },
    },
  ],
  [
    'server/world/exchange.ts',
    'function deal(',
    'op',
    {
      open: { cancel: 'both get back what they have put down' },
      closed: all('hands goods over', 'start', 'accept', 'add', 'pay', 'clear', 'lock', 'finish'),
    },
  ],
  [
    'server/world/http.ts',
    '  const http = createServer(',
    'action',
    {
      open: {
        ...all('the way in', 'signin', 'continue', 'discard'),
        link: 'only for a guest, who has no account that anybody could have recovered',
        confirm: 'the way in, and the way back for the former owner',
        recover: 'the way back for somebody with another code',
        restore: 'the way in for a guest with the code of a device',
        void: 'ends a set of codes that nobody has kept. A take-back ends all of them anyway',
        keep: 'calls the erasing off',
        ...all('ends a session or a code of a device, and signing in starts another', 'revoke', 'logout', 'cancel'),
        issue: 'refused for a linked fighter, so for every account',
        invite: 'lets the fighter into the open world as well, and takes nothing from it',
      },
      closed: {
        codes: 'new codes would throw away those of the owner',
        saved: 'the same, one step later',
        erase: 'the end of the fighter',
      },
    },
  ],
  [
    'src/world/protocol.ts',
    'export type Intent =',
    'op',
    { open: { ...all(own, 'input', 'sync', 'leave', 'pong'), action: 'everything below, by its argument' } },
  ],
  [
    'server/world/game.ts',
    '  private action(',
    'arg',
    {
      open: {
        ...all('a group for the moment, see below', 'team:', '/^(run|vs|walk:ally):/'),
        travel: 'moves the group across the water and back',
        'walk:ally:': own,
        ...all('the way into the arena and out of it, with nothing at stake but the record', 'arena:enter', 'arena:leave'),
        'arena:': 'asks a friend for a match in there, see below',
        'tower:enter': 'leaves the world like closing the page, and refuses whoever is in a party or trades',
      },
    },
  ],
  ['server/world/friends.ts', '  action(', 'arg', { open: { no: 'ends an invitation to a match, which can be asked again' } }],
  [
    'server/world/arena.ts',
    '  private action(',
    'arg',
    {
      open: {
        halt: own,
        '/^hall:(read(:|$)|safe:)/': 'sorted elsewhere in this list',
        ...all('a match, with nothing at stake but the record', 'vs:', 'vs:leave', 'vs:decline', 'vs:wide:yes', 'vs:wide:no'),
        ...all('the same, and not even the record', 'vs:shade:', 'vs:machine:', 'vs:set:'),
      },
    },
  ],
  [
    'server/world/party.ts',
    '  action(',
    'arg',
    {
      open: all(
        'a group for the moment. It holds nothing',
        ...['accept', 'decline', 'leave', 'invite-', 'lead-', 'Đến đây', 'Nguy hiểm', 'Về bến'],
      ),
    },
  ],
  [
    'server/world/versus.ts',
    '  action(',
    'arg',
    { open: all('a match, with nothing at stake but the record', 'vs:leave', 'vs:yield', 'vs:sub:', 'vs:war:') },
  ],
  [
    'server/world/rooms.ts',
    '  action(',
    'arg',
    {
      open: all(
        'a run with others. Everybody has a chest of their own',
        ...['run:leave', 'run:ready', 'run:bell', 'run:boat', 'run:seal'],
        ...['/^run:role:(lead|blade|cover)$/', '/^run:(kiln|palace|dragon|giant|fox):(0|1):(solo|party|seek):(lead|blade|cover):(vi|sign)$/'],
        '/^run:(hunt):([012]):(solo|party|seek)$/',
      ),
    },
  ],
  [
    'server/world/region.ts',
    '  private action(',
    'arg',
    {
      open: {
        ...all(own, 'halt', 'study:stop', 'study:try', 'study:do:', 'study:', '/^train(:|$)/', 'trip:', 'ride', 'walk:'),
        ...all(own, 'revive', 'stone', 'ward:', 'salute', 'bell-dock', 'bell-shrine', 'bridge-home', 'summon'),
        ...all('something the fighter has reached', 'lake', 'shrine', 'bridge', 'bamboo', 'ferry'),
        '/^walk:ally:([\\w-]{1,64})$/': own,
        '/^(walk|hall|vs):|^ride$/': 'the orders that do not end the peace after a match',
        ...all(self, 'path:', 'focus', 'pursuit'),
        'run:drop:': 'gives up a ticket of the fighter, and the next day brings another',
        ...all('sorted elsewhere in this list', 'hall:', 'hall:safe:', '/^hall:read(:|$)/', 'vs:', 'run:'),
      },
    },
  ],
  [
    'src/world/build.ts',
    'export function craft(',
    'id',
    {
      open: all(
        self,
        ...['focus', 'pursuit', 'preset-', 'pair-', 'third', 'spread', 'sweep', 'seal', 'style-'],
        '/^(store|take|wear|print)-[0-9]+$/',
      ),
    },
  ],
  [
    'src/world/journey.ts',
    'export function journeyCommand(',
    'command',
    {
      open: all(
        self,
        ...['merit:', 'memory:', 'pet:', 'art:', 'shop:', 'story:', 'class:', 'body:', 'door:', 'lesson:', 'relic:'],
      ),
    },
  ],
];
const read = (file: string) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
/** Every word that the function compares its order with. */
function words(file: string, from: string, name: string) {
  const text = read(file),
    start = text.indexOf(from);
  expect(start, file + ' ' + from).toBeGreaterThan(-1);
  const line = text.lastIndexOf('\n', start) + 1,
    indent = /^ */.exec(text.slice(line))![0];
  const end = from.includes(' type ') ? text.indexOf(';\n', start) : text.indexOf('\n' + indent + '}', start);
  const body = text.slice(start, end);
  const kinds = from.includes(' type ') ? `\\b${name}: ('[^;}]+)` : '$^';
  const every = (pattern: string) => [...body.matchAll(new RegExp(pattern, 'g'))].map((m) => m[1]);
  return new Set([
    ...every(`\\b${name} [!=]== '([^']+)'`),
    ...every(`\\b${name}\\.startsWith\\('([^']+)'\\)`),
    ...every(`(/\\^[^\\n]*?/[a-z]*)\\.(?:exec|test)\\(${name}\\)`),
    ...every(`\\[([^\\]]*)\\]\\.includes\\(${name}\\)`).flatMap((list) => [...list.matchAll(/'([^']+)'/g)].map((m) => m[1])),
    ...every(kinds).flatMap((list) => [...list.matchAll(/'([^']+)'/g)].map((m) => m[1])),
  ]);
}
const names = (s: Sorted) => [...Object.keys(s.open ?? {}), ...Object.keys(s.closed ?? {}), ...(s.staff ?? [])];

it.each(sorted)('has sorted every order of %s, %s', (file, from, name, table) => {
  // The hours of the guild and those of a member are one order with two sides.
  const listed = names(table).map((w) => (w.startsWith('hours:') ? 'hours' : w));
  expect([...words(file, from, name)].sort()).toEqual([...new Set(listed)].sort());
});
it('hands an order about a hero nobody but that hero', () => {
  // This is why nothing in there has to be sorted word by word: melting gear, letting a pet go, buying in the shop.
  expect(read('src/world/build.ts')).toContain('export function craft(h: Hero, id: string) {');
  expect(read('src/world/journey.ts')).toContain(
    'export function journeyCommand(hero: Hero, site: Site, command: string, now: number) {',
  );
  expect(read('server/world/region.ts')).toContain(
    'export function mutation(action: string, quest?: Saying) {\n  return (hero: Hero) => {',
  );
});

/** Everybody at the dock, with a guild of three and one next door. `a` leads the first. */
function scene() {
  const ids = ['a', 'b', 'c', 'd', 'e'],
    data = newHall();
  const people = new Map<string, Person>(
    ids.map((id) => {
      const hero = freshHero(id);
      hero.linked = true;
      hero.quests.push('lake', 'shrine');
      hero.ash = 9999;
      unlock(hero, [...features], 0);
      add(hero.journey!.bench!, 'blank', 9, true);
      social(hero)!.lamps = 9;
      hero.journey!.heritage!.display = 0;
      return [id, { id, hero, recent: true }];
    }),
  );
  let now = Date.now();
  const act = (id: string, cmd: string) =>
    new Hall(data, people, { id, key: randomUUID(), cmd, dock: ids, near: ids, version: 0 }, now).perform();
  act('a', 'guild:create:0:Vân Đài');
  act('d', 'guild:create:1:Bến Cổ');
  for (const id of ['b', 'c']) {
    act('a', 'guild:invite:' + id);
    act(id, 'guild:join:' + data.guilds[0].id);
  }
  act('a', 'guild:role:b:2');
  act('a', 'guild:role:c:1');
  now += 4 * 86400000;
  const state = () => JSON.stringify([data, [...people.values()].map((p) => p.hero)]);
  return { data, people, act, state };
}
/** One order of each kind that goes through for `a`, with what has to be there before. */
type Try = [who: string, cmd: (t: ReturnType<typeof scene>) => string, before?: (t: ReturnType<typeof scene>) => void];
const first = (t: ReturnType<typeof scene>) => t.data.guilds[0],
  next = (t: ReturnType<typeof scene>) => t.data.guilds[1];
const flagged = (t: ReturnType<typeof scene>) => void (first(t).stage = 2);
const tries: Record<string, Try> = {
  'guild:take': ['a', () => 'guild:take:0'],
  'guild:drop': ['a', () => 'guild:drop', (t) => t.act('a', 'guild:take:0')],
  'guild:hours:me': ['a', () => 'guild:hours:me:3'],
  'guild:exhibit': ['a', () => 'guild:exhibit'],
  'guild:collect': ['a', () => 'guild:collect', (t) => t.act('a', 'guild:exhibit')],
  'guild:cancel': ['a', () => 'guild:cancel', (t) => t.act('a', 'guild:close:' + first(t).id)],
  'guild:undo': ['a', () => 'guild:undo', (t) => t.act('a', 'guild:offer:b')],
  'guild:create': ['e', () => 'guild:create:2:Lá Sen'],
  'guild:apply': ['e', (t) => 'guild:apply:' + next(t).id],
  'guild:join': ['e', (t) => 'guild:join:' + first(t).id, (t) => t.act('a', 'guild:invite:e')],
  'guild:withdraw': ['e', (t) => 'guild:withdraw:' + first(t).id, (t) => t.act('a', 'guild:invite:e')],
  'guild:leave': ['b', () => 'guild:leave'],
  'guild:expel': ['a', () => 'guild:expel:c'],
  'guild:close': ['a', (t) => 'guild:close:' + first(t).id],
  'guild:offer': ['a', () => 'guild:offer:b'],
  'guild:elect': ['b', () => 'guild:elect:b', (t) => void (first(t).active = 1)],
  'guild:agree': ['b', () => 'guild:agree', (t) => t.act('a', 'guild:offer:b')],
  'guild:role': ['a', () => 'guild:role:c:2'],
  'guild:invite': ['a', () => 'guild:invite:e'],
  'guild:accept': ['a', () => 'guild:accept:e', (t) => t.act('e', 'guild:apply:' + first(t).id)],
  'guild:deny': ['a', () => 'guild:deny:e', (t) => t.act('e', 'guild:apply:' + first(t).id)],
  'guild:notice': ['a', () => 'guild:notice:1'],
  'guild:hours:guild': ['a', () => 'guild:hours:guild:3'],
  'guild:greet': ['a', () => 'guild:greet:1', flagged],
  'guild:dye': ['a', () => 'guild:dye:1', flagged],
  'guild:lamps': ['a', () => 'guild:lamps:0', flagged],
  'guild:give': ['a', () => 'guild:give:blank'],
};
const orders = (from: string) => sorted.find(([, f]) => f === from)![3];
const refusal = (t: ReturnType<typeof scene>, id: string, cmd: string) => {
  try {
    t.act(id, cmd);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

it('lets an unsettled chief or member do only what stays with them in the guild', () => {
  const { open, closed } = orders('export function guildAction(');
  const every = [...Object.keys(open!), ...Object.keys(closed!)].map((w) => 'guild:' + w);
  expect(Object.keys(tries).sort()).toEqual(every.sort());
  for (const [name, [who, cmd, before]] of Object.entries(tries)) {
    const prepared = () => {
      const t = scene();
      before?.(t);
      return t;
    };
    // As ever for somebody whose account has not changed hands, so none of them is refused for another reason.
    const usual = prepared();
    expect(refusal(usual, who, cmd(usual)), name).toBe('');
    const t = prepared(),
      was = t.state();
    t.people.get(who)!.unsettled = true;
    const refused = refusal(t, who, cmd(t));
    if (name.slice(6) in open!) expect([refused, t.state() !== was], name).toEqual(['', true]);
    else expect([refused, t.state() === was], name).toEqual([locked, true]);
    // The others in the guild go on as before.
    const other = prepared();
    for (const p of other.people.values()) p.unsettled = p.id !== who;
    expect(refusal(other, who, cmd(other)), name).toBe('');
  }
});
it('refuses every other order of the hall that is not listed as open, also one that nobody has written yet', () => {
  const t = scene();
  t.people.get('a')!.unsettled = true;
  const hall = {
    war: orders('export function warAction('),
    teach: orders('export function teach('),
    safe: orders('  private privacy('),
    review: orders('export function reviewFee('),
  };
  for (const [kind, { open, closed, staff = [] }] of Object.entries(hall)) {
    for (const op of Object.keys(open!)) expect(refusal(t, 'a', `${kind}:${op}:b:0`), kind + ':' + op).not.toBe(locked);
    for (const op of [...Object.keys(closed ?? {}), ...staff, 'new'])
      expect(refusal(t, 'a', `${kind}:${op}:b:0`), kind + ':' + op).toBe(locked);
  }
  for (const cmd of ['guild:new', 'guild:hours', 'guild:hours:all:3', 'guild', 'new', 'guild:take2:0', 'safe:quiet2'])
    expect(refusal(t, 'a', cmd), cmd).toBe(locked);
  // Reading is nothing one could lose.
  expect(refusal(t, 'a', 'read')).toBe('');
});
it('has the market closed by its own lock, which starts at the same moment', () => {
  const t = scene(),
    a = t.people.get('a')!;
  const market = orders('export function exchange('),
    deal = orders('function deal(');
  const closed = [
    ...Object.keys(market.closed!).filter((w) => w !== 'trade'),
    ...Object.keys(deal.closed!).map((w) => 'trade:' + w),
    // Bidding is what is left at the end of the function, without a word of its own.
    ...['bid', 'new'],
  ];
  const open = [...Object.keys(market.open!), ...Object.keys(deal.open!).map((w) => 'trade:' + w)];
  a.unsettled = true;
  a.linked_at = Date.now() + 4 * 86400000;
  for (const op of closed) expect(refusal(t, 'a', 'market:' + op + ':b:1:1'), op).toMatch(/giờ sau khi liên kết/);
  for (const op of open) expect(refusal(t, 'a', 'market:' + op + ':b:1:1'), op).not.toMatch(/sau khi liên kết/);
});
it.skipIf(!process.env.WORLD_TEST_DB)('refuses the orders of the account page that would end the account or its codes', () =>
  lodge(async (t, pg) => {
    const { codes } = await household(t, pg);
    const holder = t.browser();
    // Codes were on the screen of somebody else when the account was recovered, and nobody had kept them yet.
    await take(holder, 'other', codes[0]);
    const { rows } = await pg.query(
      `INSERT INTO world_account_code(hash,account,batch) SELECT 'waits',id,gen_random_uuid() FROM world_account
       WHERE fighter IS NOT NULL RETURNING batch`,
    );
    for (const action of Object.keys(orders('  const http = createServer(').closed!))
      expect(await holder.post({ action, set: rows[0].batch }), action).toEqual({ status: 409, error: locked, said: [{ code: settling }] });
    expect(await holder.read()).toMatchObject({ name: 'Miên', account: { codes: 7 } });
  }),
  60000,
);
