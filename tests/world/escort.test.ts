import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { digest } from '../../server/world/accounts';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { freshHero, type Reward } from '../../src/world/build';
import { projectGoal, shares } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { HZ } from '../../src/world/protocol';
import { offset, origin, places } from '../../src/world/shore';
import { isolated } from './isolated';
import { spoken } from './spoken';

const since = 1_800_000_000_000;
/** `a` and `b` belong to a guild and have saved the shrine, `n` is new. */
function walk() {
  const commands: Extract<RegionEvent, { op: 'command' }>[] = [];
  const region = new Region({ area: 'shore', limit: 5, saved: null }, (e) => {
    if (e.op === 'command') commands.push(e);
  });
  const seats = ['a', 'b', 'n'].map((id) => {
    const hero = freshHero(id);
    hero.linked = true;
    if (id !== 'n') {
      unlock(hero, [...features], 0);
      hero.quests.push('shrine');
      hero.journey!.friends!.guild = { id: 'g', rank: 0, since };
    }
    return { id, hero, receipt: '', place: initial(), epoch: '1', connected: true };
  });
  region.handle({ op: 'join', seats });
  const { zone } = region,
    at = (id: string) => zone.people.get(id)!;
  for (const m of zone.mobs.values()) Object.assign(m, { hp: 0, respawn: Infinity });
  /** Everybody named goes to the same place, a step apart, and stays some seconds. */
  const go = (ids: string[], to: { x: number; z: number }, seconds = 2) => {
    ids.forEach((id, i) => Object.assign(at(id), offset(to, i, 2)));
    for (let i = 0; i < seconds * HZ; i++) region.step();
  };
  const half = { x: (origin.x + places.shrine.x) / 2, z: (origin.z + places.shrine.z) / 2 };
  let n = 0;
  const touch = () => {
    region.handle({
      op: 'action',
      id: 'n',
      request: { op: 'action', epoch: '1', seq: ++n, version: 0, id: 'k' + n, arg: 'shrine' },
    } as never);
    return commands.at(-1);
  };
  return { go, at, touch, half, away: { x: places.shrine.x, z: places.shrine.z + 60 } };
}
it('sees who of a guild has walked with a newcomer from the dock to the shrine', () => {
  const w = walk();
  w.go(['a', 'n'], origin);
  w.go(['a', 'n'], w.half);
  w.go(['a', 'n'], places.shrine);
  expect(w.touch()).toMatchObject({ id: 'n', quest: { code: 'tidings.tabletKept' }, guide: 'a' });
});
it('thanks nobody who only waits at one end, comes from elsewhere, loses them for long, or has done it often', () => {
  const guide = (f: (w: ReturnType<typeof walk>) => void) => {
    const w = walk();
    // Nobody else at the dock.
    Object.assign(w.at('b'), w.away);
    f(w);
    const c = w.touch();
    expect(spoken(c?.quest)).toBe('Đã lưu bia hồi sinh');
    return c!.guide;
  };
  const whole = (w: ReturnType<typeof walk>) => {
    w.go(['a', 'n'], origin);
    w.go(['a', 'n'], w.half);
    w.go(['a', 'n'], places.shrine);
  };
  expect(guide(whole)).toBe('a');
  // Waits at the shrine.
  expect(
    guide((w) => {
      Object.assign(w.at('a'), places.shrine);
      w.go(['n'], origin);
      w.go(['n'], w.half, 12);
      w.go(['n'], places.shrine);
    }),
  ).toBeUndefined();
  // Says goodbye at the dock.
  expect(
    guide((w) => {
      w.go(['a', 'n'], origin);
      w.go(['n'], w.half, 12);
      w.go(['n'], places.shrine);
    }),
  ).toBeUndefined();
  // A few seconds behind is still together, and quarter of a minute is not.
  const behind = (seconds: number) =>
    guide((w) => {
      w.go(['a', 'n'], origin);
      Object.assign(w.at('a'), w.away);
      w.go(['n'], w.half, seconds);
      w.go(['a', 'n'], places.shrine);
    });
  expect(behind(6)).toBe('a');
  expect(behind(15)).toBeUndefined();
  expect(
    guide((w) => {
      w.at('a').hero.journey!.friends!.blocks.push({ id: 'n', name: 'n' });
      whole(w);
    }),
  ).toBeUndefined();
  expect(
    guide((w) => {
      delete w.at('a').hero.journey!.friends!.guild;
      whole(w);
    }),
  ).toBeUndefined();
  // The feature is off, as it is for everybody today.
  expect(
    guide((w) => {
      unlock(w.at('a').hero, [], 0);
      whole(w);
    }),
  ).toBeUndefined();
});
it.skipIf(!process.env.WORLD_TEST_DB)(
  'counts a newcomer once for ever, never the second fighter of the same person, and lamps only by hand',
  () =>
    isolated(async (current, reopen, admin) => {
      const make = async (name: string, guest = false) => {
        const token = await current().create(name),
          { id } = await current().lookup(token);
        if (!guest)
          await current().command(id, 'link', 'link', 0, (h) => {
            h.linked = true;
            h.quests.push('lake', 'shrine');
            return '';
          });
        const read = async () => (await current().lookup(me.token)).hero;
        const call = async (cmd: string) =>
          current().hall({
            ...{ id, cmd, dock: [id], near: [], key: randomUUID() },
            version: (await read()).version,
          });
        const me = { id, token, read, call };
        return me;
      };
      const chief = await make('Vân');
      await chief.call('guild:create:0:Vân Đài');
      const led = async () => (await chief.read()).journey!.friends!.led ?? 0;
      const come = async (n: { id: string; read: () => Promise<{ version: number }> }, key = randomUUID() as string) =>
        current().guided(n.id, key, (await n.read()).version, 'Đã lưu bia hồi sinh', chief.id);
      const lam = await make('Lâm', true);
      const rows = await come(lam, 'first');
      expect(rows.map((r) => [r.id, r.message])).toEqual([
        [lam.id, 'Đã lưu bia hồi sinh'],
        [chief.id, 'Đã dẫn một người mới tới bia đá · Góp cho bang được 10 điểm'],
      ]);
      expect((await lam.read()).quests).toContain('shrine');
      expect(await led()).toBe(1);
      // The same request again, another one, and one after a restart.
      await come(lam, 'first').catch(() => {});
      await expect(come(lam)).rejects.toThrow('Đã hoàn thành');
      await reopen();
      await expect(come(lam)).rejects.toThrow('Đã hoàn thành');
      expect(await led()).toBe(1);

      // A guest whose browser signed in to the account of the guide.
      const own = await make('Sơn', true),
        who = { issuer: 'https://id.test', subject: 'van' };
      chief.token = (await current().login({ who, current: chief.token, expected: null, label: 'Web' })).token;
      await admin.query(
        "UPDATE world_character SET recovery_key='k',recovery_until=now()+interval '1 day' WHERE id=$1",
        [own.id],
      );
      expect(await current().login({ who, current: own.token, expected: chief.id, label: 'Web' })).toMatchObject({
        id: chief.id,
        prior: own.id,
      });
      // They come back with the recovery code, in another browser.
      await admin.query("UPDATE world_character SET session_key=$2,session_until=now()+interval '1 day' WHERE id=$1", [
        own.id,
        digest(own.token),
      ]);
      expect((await come(own)).map((r) => r.id)).toEqual([own.id]);
      expect((await own.read()).quests).toContain('shrine');
      expect(await led()).toBe(1);

      const gave = await chief.call('guild:give:guide');
      expect(gave.view!.guild).toMatchObject({ points: shares.guide, stage: 0 });
      expect(await led()).toBe(0);

      // Nine kills by hand and any number by automatic hunting are no lamp. The tenth by hand is.
      const kill = (automatic: boolean) => {
        const reward: Reward = { source: 'mob/' + randomUUID(), kind: 'mob', camp: 0 };
        if (automatic) reward.automatic = { run: randomUUID(), seconds: 5 };
        return current().settle({ grants: { [chief.id]: reward } }, 1);
      };
      const lamps = async () => (await chief.read()).journey!.friends!;
      for (let i = 0; i < 25; i++) await kill(true);
      expect(await lamps()).toMatchObject({ lamps: 0, hunted: 0 });
      for (let i = 0; i < 9; i++) await kill(false);
      await kill(true);
      expect(await lamps()).toMatchObject({ lamps: 0, hunted: 9 });
      await kill(false);
      expect(await lamps()).toMatchObject({ lamps: 1, hunted: 0 });
      const after = await chief.call('guild:give:light');
      expect(after.view!.guild!.points).toBe(shares.guide + shares.light);
      expect(projectGoal(0)).toBe(30 * shares.light);
    }),
);
