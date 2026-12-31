/**
 * Whether a fighter is a man or a woman. It is only seen: no rule asks for it, no tape and no board keeps it, and it can be changed
 * whenever nobody is fighting.
 */
import type { Calling } from './callings';

export const bodies = ['male', 'female'] as const;
export type BodyId = (typeof bodies)[number];
export const isBody = (value: unknown): value is BodyId => bodies.includes(value as BodyId);

/** Whom everybody saw before there was a choice. Whoever has not chosen stays the same, also for a page or a server from before. */
export const usual: Readonly<Record<Calling, BodyId>> = { sword: 'male', fist: 'male', seal: 'female' };
export const bodyOf = (calling: Calling = 'sword', body?: BodyId): BodyId => body ?? usual[calling];
export const otherThan = (body: BodyId): BodyId => (body === 'male' ? 'female' : 'male');
