/**
 * For the operator, when somebody has given their fighter a name that nobody should have to read. Also while the world runs.
 *
 *   node world.mjs --rename <name>             who is called that, each with the eight signs of the fighter
 *   node world.mjs --rename <name> <new name>  gives another one, if only one fighter has it
 *   node world.mjs --rename <signs> <new name> the same for one of several
 *
 * The boards, the lobby and every match from then on show the new one. It is no deed of the fighter, so it leaves no receipt
 * and no new version: an order on its way stays valid. What others have written down already, as the list of their last
 * matches or the book of a guild, keeps the old one. A game that is open shows it from the next reward on, or when the page is loaded again.
 */
import type pg from 'pg';

/** A name as somebody may have it, without the spaces around it. */
export const tidied = (name: unknown) =>
  typeof name === 'string' && /^([\p{L}\p{M}0-9 _-]){2,18}$/u.test(name.trim()) ? name.trim() : undefined;

type Found = { id: string; name: string; xp: number; created: Date; only: boolean };
export async function rename(db: pg.Client, [who = '', to]: string[]) {
  const { rows } = await db.query<Found>(
    `SELECT c.id,c.hero->>'name' AS name,(c.hero->>'xp')::int AS xp,c.created,
      EXISTS(SELECT 1 FROM world_arena_guest g WHERE g.fighter=c.id) AS only
     FROM world_character c WHERE (lower(c.hero->>'name')=lower($1) OR left(c.id::text,8)=lower($1))
      AND NOT EXISTS(SELECT 1 FROM world_access a WHERE a.owner=c.id AND a.kind='erased') ORDER BY c.created LIMIT 50`,
    [who.trim()],
  );
  const told = rows.map(
    (r) => `${r.id.slice(0, 8)}  ${r.name}, ${r.xp} cultivation, since ${r.created.toISOString().slice(0, 10)}${r.only ? ', only in the arena' : ''}`,
  );
  if (!rows.length) throw Error('no fighter has this name or these eight signs');
  if (to === undefined) return told;
  const name = tidied(to);
  if (!name) throw Error('a name has 2 to 18 letters, digits, spaces, _ or -');
  if (rows.length > 1) throw Error(['more than one fighter is meant. Give the eight signs of one of them:', ...told].join('\n'));
  await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{name}',to_jsonb($2::text)) WHERE id=$1", [rows[0].id, name]);
  return [`${rows[0].name} is now ${name}`];
}
