import type { ComponentType } from 'react';
import type { BladeArchetype } from '../../game/types';
import type { PlainKey, Say } from '../../i18n';
import type { Slot } from '../../slots';
import type { Needs, Reason, Seen } from '../../world/crafts/craft';
import type { Frame, Pose } from '../../world/protocol';
import type { IconName } from '../parts/icons';

/** What the screen shows of the skills of one calling. */
export interface Look {
  /** By the name of the move: what it is called with room for a word on it, what it is called under a thumb, its sign, and what the
   * page of techniques says of it. `takes`: what it needs if it has no rest. `outside`: what else holds in the open world, but neither in
   * a match nor in the Tower. `former`: what a server
   * without the switch `skills_still` has on Q instead, and `before` what it needs and does on such a server. */
  skills: Partial<Record<string, { name: PlainKey; short: PlainKey; icon: IconName; says: PlainKey; takes?: PlainKey; outside?: PlainKey; before?: { says: PlainKey; takes: PlainKey }; former?: true }>>;
  /** The name and the sign of a slot for as long as what stands in it lacks something and nobody can say which of several it will be. */
  waits?: Partial<Record<Slot, { name: PlainKey; short: PlainKey; icon: IconName }>>;
  /** What a slot is called in the list of keys. */
  slots: Partial<Record<Slot, PlainKey>>;
  /** Why one of them did nothing, unless every calling knows that reason. */
  reasons: Partial<Record<Reason, PlainKey>>;
  /** What is around him that one of them needs. */
  around?(f: Frame, self: Pose, actors: readonly Pose[]): Omit<Needs, 'craft'>;
  /** It goes on right now, or can be used where that is rare. */
  lit?(id: string, craft: Seen, usable: boolean): boolean;
  /** What he gathers for the skill of a slot, round its button, and all of it for whoever cannot see that. */
  gauges?: Partial<Record<Slot, ComponentType<{ craft: Seen }>>>;
  Meters?: ComponentType<{ craft: Seen; t: Say }>;
  /** The outer of these rings as a share, where there is only room for a bar. */
  shares?: Partial<Record<Slot, (craft: Seen) => number | undefined>>;
  /** In the Tower: what of it undoes the foes of each family of blades. */
  undoes?: Record<BladeArchetype, readonly PlainKey[]>;
  /** The slot of the skill that ends a lord on his knees in the Tower, where that is not the dash. */
  ends?: Slot;
}
