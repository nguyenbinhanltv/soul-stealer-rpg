/** The gate at Bến Đèn: who is let through, that the seat behind them is free at once, and that they stand where they stood. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorldLink } from '../../src/net/world';
import { DEFAULTS, flags } from '../../src/flags';
import { features } from '../../src/world/journey';
import { HZ } from '../../src/world/protocol';
import { atTower, origin, safe, towerDoor } from '../../src/world/shore';
import { localActions } from '../../src/ui/WorldPanels';
import { arenaTest, fighter, flush, type World } from './gateway';

const at = { x: towerDoor.x + 1, z: towerDoor.z + 1 };
const through = (page: ReturnType<World['join']>) => page.replies.some((r) => r.op === 'tower');
const keptOf = (w: World, id: string) => w.saved.findLast(([who]) => who === id)?.[1];

describe('the gate', () => {
  it('stands in the peace of the dock, away from where everybody arrives', () => {
    expect(safe(towerDoor)).toBe(true);
    expect(atTower(at, 'shore')).toBe(true);
    // The same spot on the lake is only ice.
    expect(atTower(at, 'lake')).toBe(false);
    expect(atTower(origin, 'shore')).toBe(false);
  });

  it('leads out of the region, whose seat is free at once, and back to the same spot', () =>
    arenaTest({ limit: 1 }, async (w) => {
      const page = w.join('a', { place: at });
      await w.step(4);
      expect(w.join('b').notes).toEqual(['Vùng đã đầy. Thử lại sau.']);
      await page.act('tower:enter');
      expect(through(page)).toBe(true);
      expect(page.ws.close).toHaveBeenCalledWith(1000);
      expect([w.game.players.has('a'), w.parts.shore!.population, w.parts.shore!.zone.people.has('a')]).toEqual([false, 0, false]);
      expect(keptOf(w, 'a')).toMatchObject(at);
      const guest = w.join('b');
      expect(guest.in).toBe(true);
      await w.step(4);

      // Nobody keeps the seat, so whoever comes back is told like everybody else.
      expect(w.join('a', { place: keptOf(w, 'a') }).notes).toEqual(['Vùng đã đầy. Thử lại sau.']);
      guest.send({ op: 'leave' });
      guest.drop();
      w.clock.mockReturnValue(Date.now() + 31000);
      w.game.tick();
      await flush();
      const back = w.join('a', { place: keptOf(w, 'a') });
      await w.step(8);
      expect(back.in).toBe(true);
      expect(w.parts.shore!.zone.people.get('a')).toMatchObject(at);
    }));

  it('does not set anybody down at the dock half a minute later, as it does with a page that is gone', () =>
    arenaTest({}, async (w) => {
      const page = w.join('a', { place: at });
      await w.step(4);
      await page.act('tower:enter');
      page.drop();
      w.clock.mockReturnValue(Date.now() + 31000);
      w.game.tick();
      await flush();
      expect(keptOf(w, 'a')).toMatchObject(at);
    }));

  it('stays shut without the feature, and does nothing at all then', () =>
    arenaTest({}, async (w) => {
      const page = w.join('a', { place: at, hero: fighter('a', features.filter((f) => f !== 'tower_gate')) });
      await w.step(4);
      await page.act('tower:enter');
      expect(page.notes).toEqual(['Cổng Tháp đang đóng.']);
      expect([through(page), w.parts.shore!.population]).toEqual([false, 1]);
    }));

  it('lets nobody through from afar, out of a fight, from the arena or out of a party', () =>
    arenaTest({}, async (w) => {
      const page = w.join('a', { place: origin });
      const { zone } = w.parts.shore!;
      await w.step(4);
      await page.act('tower:enter');
      expect(page.notes.at(-1)).toBe('Hãy đến gần ngọn tháp ở Bến Đèn.');

      const me = zone.people.get('a')!;
      Object.assign(me, at);
      me.combat = zone.t + 5 * HZ;
      await page.act('tower:enter');
      expect(page.notes.at(-1)).toBe('Hãy thoát giao tranh trước');
      me.combat = 0;
      me.dead = 5;
      await page.act('tower:enter');
      expect(page.notes.at(-1)).toBe('Hãy hồi sinh trước');
      me.dead = 0;

      const mate = w.join('b', { place: at });
      await w.step(8);
      await page.act('team:invite-b');
      await mate.act('team:accept');
      expect(w.game.parties.ids('a')).toEqual(['a', 'b']);
      await page.act('tower:enter');
      expect(page.notes.at(-1)).toBe('Hãy rời nhóm trước. Bạn vào Tháp một mình.');
      await page.act('team:leave');

      await page.act('arena:enter');
      await w.step(4);
      await page.act('tower:enter');
      expect(page.notes.at(-1)).toBe('Rời Võ Đài trước');
      expect(through(page)).toBe(false);
      expect([...w.game.players.keys()]).toEqual(['a', 'b']);
      // Whoever was refused can go on as before.
      expect(w.game.players.get('a')!.moving).toBe(false);
    }));

  it('takes one press for one way, and a page that lost its connection meanwhile is back at the gate', () =>
    arenaTest({}, async (w) => {
      const page = w.join('a', { place: at });
      await w.step(4);
      page.send({ op: 'action', version: 0, id: 'one', arg: 'tower:enter' });
      page.send({ op: 'action', version: 0, id: 'two', arg: 'tower:enter' });
      page.drop();
      await flush();
      expect(page.notes).toEqual([]);
      expect(w.game.players.has('a')).toBe(false);
      const back = w.join('a', { place: keptOf(w, 'a'), resume: page.epoch });
      await w.step(4);
      expect(back.in).toBe(true);
      expect(w.parts.shore!.zone.people.get('a')).toMatchObject(at);
    }));
});

describe('the page', () => {
  afterEach(() => void Object.assign(flags, DEFAULTS));
  const listed = (place: object, on = features as readonly (typeof features)[number][], area = 'shore') =>
    localActions({ hero: fighter('a', on), frame: { area }, self: { id: 'a', hp: 1, ...place } } as unknown as Parameters<typeof localActions>[0]).map(([id]) => id);

  it('names the gate first to whoever stands before it, and only where there is a way back', () => {
    // Without the lobby there is nothing that would lead back.
    Object.assign(flags, { hub: false });
    expect(listed(at)).not.toContain('tower:enter');
    Object.assign(flags, { hub: true });
    expect(listed(at)[0]).toBe('tower:enter');
    expect(listed(origin)).not.toContain('tower:enter');
    expect(listed(at, features.filter((f) => f !== 'tower_gate'))).not.toContain('tower:enter');
    expect(listed(at, features, 'lake')).not.toContain('tower:enter');
  });

  it('does not connect again once it is through', () => {
    vi.useFakeTimers();
    const open = vi.fn();
    class Socket {
      onclose?: (e: object) => void;
      constructor() {
        open(this);
      }
      close() {
        this.onclose?.({ code: 1000 });
      }
      send() {}
    }
    vi.stubGlobal('window', { addEventListener() {}, setTimeout, clearTimeout });
    vi.stubGlobal('location', new URL('http://localhost/'));
    vi.stubGlobal('WebSocket', Socket);
    try {
      const heard = vi.fn(),
        link = new WorldLink(heard, () => {});
      link.connect();
      link.take({ op: 'tower' });
      vi.advanceTimersByTime(60000);
      expect(heard).toHaveBeenCalledExactlyOnceWith({ op: 'tower' });
      expect(open).toHaveBeenCalledTimes(1);
      expect(link.connected).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
