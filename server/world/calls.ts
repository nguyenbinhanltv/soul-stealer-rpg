import type { Reply, Signal } from '../../src/world/protocol';
import type { Instruction } from './region';

const last = new WeakMap<{ id: string }, Signal>();
/** Passes a call from the party on to the region, where the fox of whoever hears it can tell the way. The roster hands
 * a call only to members who may hear it, so nobody else is ever named. Returns what the region has to be told. */
export function heard(who: { id: string }, msg: Reply): Instruction | undefined {
  if (msg.op !== 'team') return;
  const { ping, members } = msg,
    { id } = who,
    from = last.get(who)?.from;
  if (ping?.from === id) return;
  // To go home is no call to come, and ends an earlier one of the same person.
  if (ping && ping.said?.code !== 'tidings.calledHome') {
    last.set(who, ping);
    return { op: 'call', id, call: ping };
  }
  if (from === undefined || (ping ? ping.from !== from : members.some((m) => m.id === from))) return;
  last.delete(who);
  return { op: 'call', id };
}
