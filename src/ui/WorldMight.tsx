import { resolveHero, strength, type Hero, type Source } from '../world/build';
import { charmName, figure, given, weaponName } from '../world/compare';
import { ahead, gift, profile, realms, weight } from '../world/progression';
import { lordsOf } from '../world/relics';
import { applied } from '../world/workshop';
import { voiceOf } from '../world/voice';
import { useT } from '../i18n/useT';

/** One number for strength and where it comes from. Every figure is what the server fights with, or the difference that a
 * source makes to it. */
export function Might({ hero }: { hero: Hero }) {
  const t = useT('world'),
    v = voiceOf(hero),
    { total, health, parts } = strength(hero),
    { resonance } = resolveHero(hero),
    gear = applied(hero),
    rank = profile(hero)!;
  const names: Record<Source, [string, string]> = {
    realm: ['Võ cảnh', realms[rank.rank][0]],
    weapon: ['Vũ khí', weaponName(hero)],
    charm: ['Bùa', charmName(hero) + (resonance ? ' · Bộ ' + { Dawn: 'Bình Minh', Mist: 'Sương Mai' }[resonance] : '')],
    forge: ['Cường hóa', 'Vũ khí +' + gear.weapon + ' · Bùa +' + gear.charm],
    skills: ['Kỹ năng', 'Neo trụ'],
    line: ['Nét khắc', 'Nhẹ chân'],
    soul: [t('relics.souls'), t('relics.count', { n: hero.journey?.relics?.taken.length ?? 0, all: lordsOf(hero).length })],
  };
  const shown: Source[] = ['realm', 'weapon', 'charm', 'forge', 'skills', 'line', 'soul'];
  const rows = shown.map((source) => parts.find((p) => p.source === source)!).filter((p) => p.source === 'realm' || given(p).length);
  const next = ahead(hero);
  return (
    <section className="hub-might" aria-label="Lực chiến">
      <h3>
        Lực chiến <b className="display">{figure(total)}</b>
      </h3>
      <table>
        <tbody>
          <tr>
            <th scope="row">
              Gốc của lớp
              <small>100 lực · {health} HP</small>
            </th>
            <td>{figure(1000)}</td>
          </tr>
          {rows.map((p) => (
            <tr key={p.source}>
              <th scope="row">
                {names[p.source][0]} · {v(names[p.source][1])}
                <small>{given(p).join(' · ') || 'Chưa cộng'}</small>
              </th>
              <td data-gain={p.worth ? p.worth > 0 : undefined}>{p.worth ? (p.worth > 0 ? '+' : '−') + figure(Math.abs(p.worth)) : '0'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {next && (
        <p>
          {rank.waiting ? 'Phá cảnh' : 'Cảnh sau'} · {gift(next, weight(hero))}
        </p>
      )}
      {parts.some((p) => p.tempo || p.poise) && <p>Tốc và Tư thế không tính vào Lực chiến.</p>}
    </section>
  );
}
