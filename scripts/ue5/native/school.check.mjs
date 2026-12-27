import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { it } from 'vitest';
import { AUGMENTS, GEAR, SKILLS, mastery, resolveBuild, validBuild } from '../../../src/game/schoolBuild';

it('matches the web skill tree, mastery gates, equipment and resonance across all subsets', () => {
  const input = [], expected = [];
  function add(xp, skills, augment, weapon, charm) {
    input.push([xp, skills.length, ...skills, augment, weapon, charm].join(' '));
    const build = { skills, augment, weapon, charm };
    if (!validBuild(build, xp)) return expected.push('invalid');
    const { power, tempo, health, poise, resonance } = resolveBuild(build);
    expected.push([mastery(xp), power, tempo, health, poise, resonance || '-']);
  }
  const gear = slot => Object.keys(GEAR).filter(key => GEAR[key].slot === slot);
  for (const xp of [0, 24, 25, 49, 50, 74, 75, 99, 100, 10000000]) {
    for (let mask = 0; mask < 64; mask++) {
      const skills = Object.keys(SKILLS).filter((_, i) => mask & (1 << i)).reverse();
      for (const augment of AUGMENTS) for (const weapon of gear('weapon')) for (const charm of gear('charm')) {
        add(xp, skills, augment, weapon, charm);
      }
    }
  }
  add(100, ['focus', 'focus'], 'plain', 'sun', 'coal');
  add(100, ['unknown'], 'plain', 'sun', 'coal');
  add(100, [], 'plain', 'coal', 'sun');
  add(100, ['pursuit'], 'unknown', 'reed', 'cord');
  assert.equal(input.length, 17284);
  const proc = spawnSync(process.env.HK_NATIVE_DIR + '/school', [],
    { input: input.join('\n') + '\n', encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, proc.stderr);
  const rows = proc.stdout.trim().split(/\r?\n/);
  assert.equal(rows.length, expected.length);
  rows.forEach((line, i) => {
    const result = line === 'invalid' ? line : line.split(' ').map((v, k) => k === 5 ? v : Number(v));
    assert.deepEqual(result, expected[i], input[i]);
  });
});
