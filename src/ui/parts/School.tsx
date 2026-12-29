import { useState } from 'react';
import type { Practice } from '../../engine/practice';
import {
  AUGMENTS, GEAR, SKILLS, mastery, points, resolveBuild, spent,
  type Build, type Gear, type Skill,
} from '../../game/schoolBuild';
import { readSchool, writeSchool, type Profile } from '../../storage/school';
import { useT } from '../../i18n/useT';
import { pointed } from '../format';
import { useSaved } from '../hooks';
import type { GameCommands } from '../store';
import { Button } from './Button';

const skills = Object.keys(SKILLS) as Skill[];
const gear = Object.keys(GEAR) as Gear[];

export function School({ game, biome }: { game: GameCommands; biome: Practice['biome'] }) {
  const t = useT('tower');
  const [profile, setProfile] = useSaved(readSchool);
  const [failed, setFailed] = useState(false);
  const title = <h3 id="school-title" tabIndex={-1} className="menu__label">{t('school.title')}</h3>;
  if (!profile) return <section className="settings__part">
    {title}
    <p>{t('school.broken')}</p>
  </section>;
  const { active, xp, presets, effects, bestWave, last } = profile;
  const rank = mastery(xp);
  const build = presets[active];
  const free = points(xp) - spent(build);
  const stats = resolveBuild(build);
  const save = (patch: Partial<Profile>) => {
    const next = { ...profile, ...patch };
    const ok = writeSchool(next, profile);
    setProfile(ok ? next : readSchool());
    setFailed(!ok);
    if (ok) game.tower?.soon();
  };
  function equip(patch: Partial<Build>) {
    save({ presets: presets.map((p, i) => i === active ? { ...p, ...patch } : p) });
  }
  function learn(id: Skill) {
    if (!build.skills.includes(id)) return equip({ skills: [...build.skills, id] });
    const skills = build.skills.filter(k => k !== id && SKILLS[k].requires !== id);
    equip({ skills, augment: skills.includes('pursuit') ? build.augment : 'plain' });
  }
  return <section className="settings__part school">
    {title}
    <p>{t('school.about')}</p>
    <p className="settings__hint">{t('school.earning')}</p>
    <div className="settings__line">
      <strong>{t('school.mastery', { rank, xp })} {rank < 4 && t('school.nextPoint', { xp: (rank + 1) * 25 })}</strong>
      <span>{t('school.best', { floor: bestWave || '—' })}</span>
    </div>
    {last && <p>{t('school.last', { floor: last.wave, xp: last.gained, kills: last.kills, perfects: last.perfects, finishers: last.finishers })}</p>}
    <details>
      <summary>{t('school.gear', { n: free, preset: active + 1 })}</summary>
      <div className="school__row" role="group" aria-label={t('school.presets')}>
        {presets.map((_, i) => <button key={i} type="button" aria-pressed={active === i}
          onClick={() => save({ active: i })}>{t('school.preset', { preset: i + 1 })}</button>)}
        <button type="button" disabled={!build.skills.length} onClick={() => equip({ skills: [], augment: 'plain' })}>{t('school.respec')}</button>
      </div>
      <p className="settings__hint">{t('school.rules')}</p>
      <div className="school__tree">
        {skills.map(id => {
          const { requires, cost } = SKILLS[id];
          const known = build.skills.includes(id);
          const locked = requires && !build.skills.includes(requires);
          return <button key={id} type="button" aria-pressed={known}
            disabled={!known && (!!locked || free < cost)} onClick={() => learn(id)}>
            <strong>{t(`school.${id}`)}</strong> {requires && locked && t('school.requires', { skill: t(`school.${requires}`) })}
            <span>{t(`school.${id}Rule`)}</span>
          </button>;
        })}
      </div>
      <p>{t('school.finisher')} {!build.skills.includes('pursuit') && t('school.finisherShut')}</p>
      <div className="school__row">
        {AUGMENTS.map(id => <button key={id} type="button" aria-pressed={build.augment === id}
          disabled={!build.skills.includes('pursuit')} onClick={() => equip({ augment: id })}>{t(`school.${id}`)}</button>)}
      </div>
      {(['weapon','charm'] as const).map(slot => <div key={slot}>
        <strong>{t(`school.${slot}`)}</strong>
        <div className="school__row">
          {gear.filter(k => GEAR[k].slot === slot).map(id => {
            const item = GEAR[id];
            return <button key={id} type="button" aria-pressed={build[slot] === id}
              disabled={rank < item.rank} onClick={() => equip({ [slot]: id })}>
              {t(`school.${id}`)}{item.set && ` · ${t(`school.${item.set}`)}`} {rank < item.rank && t('school.needs', { rank: item.rank })}
            </button>;
          })}
        </div>
      </div>)}
      <button type="button" aria-pressed={effects}
        onClick={() => save({ effects: !effects })}>{t('school.ink', { state: t(effects ? 'practice.on' : 'practice.off') })}</button>
    </details>
    <div className="school__stats" aria-live="polite">
      <strong>{t(stats.resonance ? `school.${stats.resonance}Set` : 'school.noSet')}</strong>
      <p>{t('school.stats', { power: pointed(t, String(+stats.power.toFixed(1))), tempo: stats.tempo, health: stats.health, poise: pointed(t, String(+stats.poise.toFixed(1))) })}</p>
      {failed && <p role="alert">{t('school.failed')}</p>}
    </div>
    <Button onClick={() => game.practice({ school: true, wave: 1, biome, blade: 'standard', safe: false })}>{t('school.enter')}</Button>
  </section>;
}
