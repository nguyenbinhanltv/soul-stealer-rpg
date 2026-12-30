import { randomInt, randomUUID } from 'node:crypto';
import type { Hero } from '../../src/world/build';
import { fresh, huntPrompt, numbers, refusal, type Grade } from '../../src/world/hunts';
import { allowed, isNext, readyPrompt, ticketFor, ticketHours, type Dungeon, type LobbyView, type Ticket } from '../../src/world/runs';
import { isLord } from '../../src/world/lords';
import { requireRule } from '../../src/world/rules';
import type { Saying } from '../../src/world/say';
import type { Settlement } from '../../src/world/zone';
import { DragonRoom } from './dragon';
import { GiantRoom } from './giant';
import { FoxRoom } from './fox';
import { Encounter } from './encounter';
import { HuntRoom } from './huntRoom';
import type { Room } from './rooms';

export const lordRooms = { dragon: DragonRoom, giant: GiantRoom, fox: FoxRoom };
type Guest = { id: string; hero: Hero };
type Shown<T> = T extends unknown ? Pick<T, Extract<keyof T, 'kind' | 'step' | 'hard' | 'grade'>> : never;
/** What a party gathers for at the dock. */
export type Goal = {
  /** Strangers who look for company meet when theirs is the same. */
  key: string;
  shown: Shown<LobbyView>;
  prompt: Saying;
  /** Wishes and signals are told only where the guardians ask for them. */
  duties: boolean;
  /** Why the door is closed for somebody, or nothing. */
  refusal(h: Hero): Saying | undefined;
  /** Whether this is a way of somebody's own, and not only help for a companion. */
  owns(h: Hero, now: number): boolean;
  open(party: Guest[], t: number, areaPreview: boolean, now: number): { room: Room; entry: Partial<Settlement> };
};

export const dungeon = (kind: Dungeon, step: number, hard: boolean): Goal => ({
  key: [kind, step, hard].join('/'),
  shown: { kind, step, hard },
  prompt: readyPrompt(kind),
  duties: true,
  refusal: (h) => allowed(h, kind),
  owns: (h, now) => isNext(h, { kind, step, hard }, now),
  open(party, t, areaPreview, now) {
    const owners = party.filter((p) => isNext(p.hero, { kind, step, hard }, now)),
      held = (p: Guest) => ticketFor(p.hero, kind, now);
    requireRule(owners.length, 'refusals.holderLeft');
    const saved = held(owners[0]);
    // A win is recorded once for each ticket and stage. Somebody who has already won here on this ticket and comes back
    // to help would get nothing and stay at this door, so only a party that shares one ticket goes on with it.
    const shared = owners.length === party.length && party.every((p) => held(p)?.id === saved?.id);
    const ticket: Ticket = {
      v: 1,
      kind,
      hard,
      step,
      seed: saved?.seed ?? randomInt(100000),
      id: (shared && saved?.id) || randomUUID(),
      members: party.map((p) => p.id),
      // One ticket serves the whole party, so nobody may lose hours to a companion whose own is about to run out.
      expires: Math.max(...owners.map((p) => held(p)?.expires ?? now + ticketHours * 3600000)),
    };
    const guests = party.filter((p) => !owners.includes(p)).map((p) => p.id);
    return {
      room: isLord(kind) ? new lordRooms[kind](ticket, t, guests, areaPreview) : new Encounter(ticket, t, guests, areaPreview),
      entry: { passage: { ticket, won: false, earned: [], guests } },
    };
  },
});

export const hunting = (grade: Grade): Goal => ({
  key: 'hunt/' + grade,
  shown: { kind: 'hunt', grade },
  prompt: huntPrompt(grade),
  duties: false,
  refusal: (h) => refusal(h, grade),
  owns: () => true,
  open(party, t, areaPreview) {
    const number = fresh(randomInt(numbers), grade, party.map((p) => p.hero.journey?.hunts?.last)),
      trail = { id: randomUUID(), grade, number, members: party.map((p) => p.id) };
    return { room: new HuntRoom(trail, t, areaPreview), entry: { trail } };
  },
});
