import { useState } from 'react';
import type { Practice } from '../../engine/practice';
import {
  AUGMENTS, GEAR, SKILLS, mastery, points, resolveBuild, spent,
  type Build, type Gear, type Skill,
} from '../../game/schoolBuild';
import { readSchool, writeSchool, type Profile } from '../../storage/school';
import { useSaved } from '../hooks';
import type { GameCommands } from '../store';
import { Button } from './Button';

const skills = Object.keys(SKILLS) as Skill[];
const gear = Object.keys(GEAR) as Gear[];
const finish = { plain: 'Directional', cyclone: 'Cyclone · sweep', lunge: 'Lunge · thrust' };
const sets = { Dawn: '+10% power', Mist: '+8% tempo · +10% poise' };

export function School({ game, biome }: { game: GameCommands; biome: Practice['biome'] }) {
  const [profile, setProfile] = useSaved(readSchool);
  const [failed, setFailed] = useState(false);
  const title = <h3 id="school-title" tabIndex={-1} className="menu__label">Kiếm Đường · Sword School</h3>;
  if (!profile) return <section className="settings__part">
    {title}
    <p>Profile unavailable or newer than this build. Your saved data was left intact.</p>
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
    <p>Unranked · Floor one in the selected season, with your starting arms. Slash late in a dash to finish. Dash or volley after contact to cancel recovery.</p>
    <p className="settings__hint">Earn 1 XP per kill, 2 per perfect defense and 5 extra per boss. Up to 100 XP per run, saved on defeat, retry or exit to title.</p>
    <div className="settings__line">
      <strong>Mastery {rank} · {xp} XP {rank < 4 && '· Next point at ' + (rank + 1) * 25}</strong>
      <span>Best floor {bestWave || '—'}</span>
    </div>
    {last && <p>Last run · Floor {last.wave} · +{last.gained} XP · {last.kills} kills · {last.perfects} perfect defenses · {last.finishers} finishers</p>}
    <details>
      <summary>Skills &amp; gear · Preset {active + 1} · {free} {free === 1 ? 'point' : 'points'} left</summary>
      <div className="school__row" role="group" aria-label="School presets">
        {presets.map((_, i) => <button key={i} type="button" aria-pressed={active === i}
          onClick={() => save({ active: i })}>Preset {i + 1}</button>)}
        <button type="button" disabled={!build.skills.length} onClick={() => equip({ skills: [], augment: 'plain' })}>Respec skills</button>
      </div>
      <p className="settings__hint">One point per skill. Removing a parent refunds its branch. Each preset saves automatically.</p>
      <div className="school__tree">
        {skills.map(id => {
          const { requires, description, cost } = SKILLS[id];
          const known = build.skills.includes(id);
          const locked = requires && !build.skills.includes(requires);
          return <button key={id} type="button" aria-pressed={known}
            disabled={!known && (!!locked || free < cost)} onClick={() => learn(id)}>
            <strong>{id}</strong>{locked && ' · Requires ' + requires}
            <span>{description}</span>
          </button>;
        })}
      </div>
      <p>Dash finisher {build.skills.includes('pursuit') ? '' : '· Learn pursuit to change'}</p>
      <div className="school__row">
        {AUGMENTS.map(id => <button key={id} type="button" aria-pressed={build.augment === id}
          disabled={!build.skills.includes('pursuit')} onClick={() => equip({ augment: id })}>{finish[id]}</button>)}
      </div>
      {(['weapon','charm'] as const).map(slot => <div key={slot}>
        <strong>{slot === 'weapon' ? 'Weapon' : 'Charm'}</strong>
        <div className="school__row">
          {gear.filter(k => GEAR[k].slot === slot).map(id => {
            const item = GEAR[id];
            return <button key={id} type="button" aria-pressed={build[slot] === id}
              disabled={rank < item.rank} onClick={() => equip({ [slot]: id })}>
              {item.label}{item.set && ' · ' + item.set}{rank < item.rank && ' · Mastery ' + item.rank}
            </button>;
          })}
        </div>
      </div>)}
      <button type="button" aria-pressed={effects}
        onClick={() => save({ effects: !effects })}>Ink &amp; guard rings · {effects ? 'On' : 'Off'}</button>
    </details>
    <div className="school__stats" aria-live="polite">
      <strong>{stats.resonance ? stats.resonance + ' resonance · ' + sets[stats.resonance] : 'Match two pieces for resonance'}</strong>
      <p>Katana power {+stats.power.toFixed(1)}% · Tempo {stats.tempo}% · +{stats.health} HP · {+stats.poise.toFixed(1)} poise</p>
      {failed && <p role="alert">Edit not saved. Check storage or changes in another tab.</p>}
    </div>
    <Button onClick={() => game.practice({ school: true, wave: 1, biome, blade: 'standard', safe: false })}>Enter school</Button>
  </section>;
}
