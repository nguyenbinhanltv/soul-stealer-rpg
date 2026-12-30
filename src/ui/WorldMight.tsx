import { resolveHero, strength, type Hero, type Source } from '../world/build';
import { charmName, given, sets, weaponName } from '../world/compare';
import { ahead, gift, profile, weight } from '../world/progression';
import { lordsOf } from '../world/relics';
import { joined, numbered, say, type Said } from '../world/say';
import { applied } from '../world/workshop';
import { number, useLines, useWords } from './words';

/** One number for strength and where it comes from. Every figure is what the server fights with, or the difference that a
 * source makes to it. */
export function Might({ hero }: { hero: Hero }) {
  const t = useLines(hero),
    v = useWords(hero),
    { total, health, parts } = strength(hero),
    { resonance } = resolveHero(hero),
    gear = applied(hero),
    rank = profile(hero)!;
  const names: Record<Source, [string, Said]> = {
    realm: [t('glossary.realm'), numbered('realm', rank.rank + 1)],
    weapon: [t('loadout.weapon'), weaponName(hero)],
    charm: [t('loadout.charm'), joined(charmName(hero), !!resonance && say('chronicle.set', { set: say(sets[resonance]) }))],
    forge: [t('field.workshop'), say('loadout.forged', gear)],
    skills: [t('arena.skills'), say('relics.third-false')],
    line: [t('arena.line'), say('lessons.light')],
    soul: [t('relics.souls'), say('relics.count', { n: hero.journey?.relics?.taken.length ?? 0, all: lordsOf(hero).length })],
  };
  const shown: Source[] = ['realm', 'weapon', 'charm', 'forge', 'skills', 'line', 'soul'];
  const rows = shown.map((source) => parts.find((p) => p.source === source)!).filter((p) => p.source === 'realm' || given(p).length);
  const next = ahead(hero);
  return (
    <section className="hub-might" aria-label={t('glossary.power')}>
      <h3>
        {t('glossary.power')} <b className="display">{number(total, 2)}</b>
      </h3>
      <table>
        <tbody>
          <tr>
            <th scope="row">
              {t('loadout.classBase')}
              <small>{t('loadout.classFigures', { health: String(health) })}</small>
            </th>
            <td>{number(1000)}</td>
          </tr>
          {rows.map((p) => (
            <tr key={p.source}>
              <th scope="row">
                {names[p.source][0]} · {v(names[p.source][1])}
                <small>{given(p).map(v).join(' · ') || t('loadout.nothingYet')}</small>
              </th>
              <td data-gain={p.worth ? p.worth > 0 : undefined}>{p.worth ? (p.worth > 0 ? '+' : '−') + number(Math.abs(p.worth), 2) : '0'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {next && (
        <p>
          {rank.waiting ? t('glossary.breakthrough') : t('loadout.nextRealm')} · {v(gift(next, weight(hero)))}
        </p>
      )}
      {parts.some((p) => p.tempo || p.poise) && <p>{t('loadout.notInMight')}</p>}
    </section>
  );
}
