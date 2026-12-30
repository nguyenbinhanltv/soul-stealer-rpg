import { distance } from '../../src/world/shore';
import { requireRule } from '../../src/world/build';
import { standing } from '../../src/world/community';
import type { Member, Reply } from '../../src/world/protocol';
import { say, textOf } from '../../src/world/say';
/** The orders for them have always been these words. */
const calls = { 'Đến đây': 'tidings.calledHere', 'Nguy hiểm': 'tidings.calledDanger', 'Về bến': 'tidings.calledHome' } as const;
export type Social = {
  safety?: () => import('../../src/world/community').Friendship | undefined;
  info: () => Member;
  send: (msg: Reply) => void;
  locked?: () => boolean;
};
export class Parties {
  private roster = new Map<string, Social>();
  private groups = new Map<string, Set<string>>();
  private invites = new Map<string, { id: string; until: number }>();
  private pings = new Map<string, number>();
  private contacts = new Map<string, number[]>();
  private permits(a: string, b: string, invitation = false) {
    const left = this.roster.get(a)?.safety?.(),
      right = this.roster.get(b)?.safety?.();
    return (
      !left?.blocks.some((p) => p.id === b) &&
      !right?.blocks.some((p) => p.id === a) &&
      (!invitation || !right?.quiet) &&
      (left?.restricted ?? 0) <= Date.now() &&
      (right?.restricted ?? 0) <= Date.now()
    );
  }
  /** A member calls guild mates from the list, wherever in the region they are. A recruit has to meet them. */
  private mates(id: string, who: string, now: number) {
    const own = this.roster.get(id)?.safety?.()?.guild;
    return !!own && standing(own, now) > 0 && this.roster.get(who)?.safety?.()?.guild?.id === own.id;
  }
  block(id: string, who: string) {
    for (const [target, inv] of this.invites)
      if ((target === id && inv.id === who) || (target === who && inv.id === id)) this.invites.delete(target);
    if (this.ids(id).includes(who)) this.leave(id);
    this.update();
  }
  add(id: string, client: Social) {
    this.roster.set(id, client);
  }
  ids(id: string) {
    return [...(this.groups.get(id) ?? [id])];
  }
  private cancelInvites(id: string) {
    for (const [key, value] of this.invites) if (value.id === id) this.invites.delete(key);
  }
  leave(id: string) {
    const group = this.groups.get(id);
    group?.delete(id);
    this.groups.delete(id);
    this.invites.delete(id);
    this.cancelInvites(id);
    if (group?.size === 1) this.groups.delete([...group][0]);
  }
  remove(id: string) {
    this.leave(id);
    this.roster.delete(id);
    this.pings.delete(id);
    this.contacts.delete(id);
  }
  update() {
    for (const [id, u] of this.roster) {
      const inv = this.invites.get(id);
      const leader = inv && inv.until > Date.now() && this.roster.get(inv.id);
      if (inv && !leader) this.invites.delete(id);
      u.send({
        op: 'team',
        members: this.ids(id).map((m) => this.roster.get(m)!.info()),
        invite: leader ? { name: leader.info().name, id: inv.id } : undefined,
      });
    }
  }
  action(id: string, arg: string) {
    const now = Date.now();
    const members = this.ids(id);
    requireRule(this.roster.has(id) && !members.some((m) => this.roster.get(m)?.locked?.()), 'dealings.partyCrossing');
    if (arg.startsWith('lead-')) {
      const who = arg.slice(5);
      requireRule(
        members[0] === id && who !== id && members.includes(who),
        'dealings.onlyLeaderHands',
      );
      requireRule(this.roster.get(who)?.info().online !== false, 'dealings.mateOffline');
      const group = new Set([who, ...members]);
      for (const member of group) this.groups.set(member, group);
      this.cancelInvites(id);
    } else if (arg.startsWith('invite-')) {
      const who = arg.slice(7);
      requireRule(this.roster.has(who) && who !== id && !this.groups.has(who), 'dealings.cannotInvite');
      requireRule(this.ids(id)[0] === id && this.ids(id).length < 4, 'dealings.leaderWithRoom');
      const a = this.roster.get(id)!.info();
      const b = this.roster.get(who)!.info();
      requireRule(b.online !== false, 'dealings.fighterOffline');
      requireRule(!a.arena && !b.arena, 'dealings.leaveArenaToInvite');
      requireRule(a.area === b.area && (distance(a, b) <= 64 || this.mates(id, who, now)), 'dealings.comeCloser');
      requireRule(
        members.every((i) => this.permits(i, who, true)),
        'dealings.cannotSendInvite',
      );
      const sent = (this.contacts.get(id) ?? []).filter((t) => t > now - 60000);
      requireRule(sent.length < 6, 'dealings.sixPartyInvites');
      this.contacts.set(id, [...sent, now]);
      this.invites.set(who, { id, until: now + 30000 });
    } else if (arg === 'accept') {
      const invite = this.invites.get(id);
      requireRule(invite && invite.until > now && this.roster.has(invite.id) && !this.groups.has(id), 'dealings.partyInviteOver');
      const group = this.groups.get(invite.id) ?? new Set([invite.id]);
      const leader = this.roster.get(invite.id)!.info();
      requireRule(
        leader.online !== false && this.roster.get(id)!.info().area === leader.area,
        'dealings.leaderElsewhere',
      );
      requireRule(![...group].some((m) => this.roster.get(m)?.locked?.()), 'dealings.partyCrossing');
      requireRule(group.size < 4 && [...group][0] === invite.id, 'dealings.partyFull');
      requireRule(
        [...group].every((m) => this.permits(m, id, true)),
        'dealings.partyInviteVoid',
      );
      group.add(id);
      for (const member of group) this.groups.set(member, group);
      this.invites.delete(id);
      this.cancelInvites(id);
      if (group.size === 4) this.cancelInvites(invite.id);
    } else if (arg === 'decline') this.invites.delete(id);
    else if (arg === 'leave') this.leave(id);
    else if (['Đến đây', 'Nguy hiểm', 'Về bến'].includes(arg)) {
      requireRule(members.length > 1, 'dealings.noParty');
      requireRule(now - (this.pings.get(id) ?? 0) >= 500, 'dealings.tooFast');
      this.pings.set(id, now);
      const { name, x, z, area } = this.roster.get(id)!.info();
      const party = members.map((k) => this.roster.get(k)!.info());
      const said = say(calls[arg as keyof typeof calls], { who: name });
      for (const m of members)
        if (this.permits(id, m) && !this.roster.get(m)?.safety?.()?.muted.includes(id))
          this.roster.get(m)?.send({
            op: 'team',
            members: party,
            ping: { text: textOf(said), said, x, z, area, from: id },
          });
      return;
    }
    this.update();
  }
}
