/** The sandbox: whatever is fought here changes neither his records nor his rank. */
import { useRef, useState, type ReactNode } from 'react';
import { RULES } from 'virtual:rules';
import { decode, encode } from '../../engine/challenge';
import { readPlan, savePlan, type Practice } from '../../engine/practice';
import { BIOME_ORDER, BONDS, FORMATION_ORDER, RELICS } from '../../game/config';
import type { BondId } from '../../game/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { schoolEnabled } from '../../storage/school';
import { pointed } from '../format';
import { useFocusWhen } from '../hooks';
import { WorkshopDoor } from '../tower/WorkshopChoices';
import { inWords } from '../notices';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Loadouts } from '../parts/Loadouts';
import { School } from '../parts/School';
import { SwordOnly } from '../parts/SwordOnly';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

const WAVES = [1, 3, 5, 10, 15, 20];
const BLADES = ['slash', 'pierce', 'crush'] as const;
const PATTERNS = ['cleave', 'leap', 'barrage'] as const;
const BOND_IDS = Object.keys(BONDS) as BondId[];
/** The floors on which a device is measured. */
const MEASURED = [3, 5, 20];

const option = (value: string, name = value) => ({ value, name, content: name });

interface SetupProps {
  setup: Practice;
  set(setup: Practice): void;
}

/** What he means to practise. It begins in the season he is in. */
export function useSetup(): [Practice, (setup: Practice) => void] {
  const biome = useHud((s) => s.biome);
  return useState<Practice>({ biome, wave: 1, safe: true, blade: 'standard' });
}

function rowsOf(t: Say, { setup, set }: SetupProps) {
  const row = (label: string, options: ReturnType<typeof option>[], value: string, change: (id: string) => Partial<Practice>) => ({
    label,
    options,
    value,
    change: (id: string) => set({ ...setup, ...change(id) }),
  });
  const switches = [option('off', t('practice.off')), option('on', t('practice.on'))];
  return [
    row(t('practice.season'), BIOME_ORDER.map((id) => option(id, t(`glossary.${id}`))), setup.biome, (id) => ({ biome: id as Practice['biome'] })),
    row(t('practice.from'), WAVES.map((wave) => option(String(wave))), String(setup.wave), (id) => ({ wave: Number(id), pattern: undefined })),
    row(t('practice.drill'), [option('none', t('practice.off')), ...PATTERNS.map((id) => option(id, t(`practice.${id}`)))], setup.pattern ?? 'none', (id) =>
      id === 'none' ? { pattern: undefined } : { wave: 5, pattern: id as Practice['pattern'] },
    ),
    row(t('practice.extra'), [option('standard', t('practice.none')), ...BLADES.map((id) => option(id, t(`practice.${id}`)))], setup.blade, (id) => ({ blade: id as Practice['blade'] })),
    row(t('practice.dash'), [option('live', t('practice.live')), option('hold', t('practice.hold'))], setup.holdDash ? 'hold' : 'live', (id) => ({ holdDash: id === 'hold' })),
    row(t('practice.benchmark'), [option('normal', t('practice.frames')), option('gpu', t('practice.gpu'))], setup.diagnostics ? 'gpu' : 'normal', (id) => ({ diagnostics: id === 'gpu' })),
    row(t('practice.arts'), switches, setup.arts ? 'on' : 'off', (id) => ({ arts: id === 'on' })),
    row(t('practice.formation'), FORMATION_ORDER.map((id) => option(id, t(`practice.${id}`))), setup.formation ?? 'peacock', (id) => ({ formation: id as Practice['formation'] })),
    row(t('practice.bond'), [option('none', t('practice.noBond')), ...BOND_IDS.map((id) => option(id, t(`short.${id}`)))], setup.bond ?? 'none', (id) => ({ bond: id === 'none' ? undefined : (id as BondId) })),
    row(t('practice.damage'), [option('safe', t('practice.safe')), option('normal', t('practice.normal'))], setup.safe ? 'safe' : 'normal', (id) => ({ safe: id === 'safe' })),
  ];
}

const Rows = (props: SetupProps) => (
  <section className="settings__part">
    {rowsOf(useT('tower'), props).map(({ label, options, value, change }) => (
      <div className="settings__line" key={label}>
        <p className="settings__label">{label}</p>
        <Choice label={label} className="choice--words" options={options} value={value} onChange={change} />
      </div>
    ))}
  </section>
);

/** What the chosen build does, and where it is kept. */
function Codex({ game, setup, set }: SetupProps & { game: GameCommands }) {
  const t = useT('tower');
  const [message, notify] = useState('');
  const load = () => {
    const plan = readPlan();
    set({ ...setup, ...plan });
    notify(t(plan.blade ? 'practice.loaded' : 'practice.nothing'));
  };
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('practice.codex')}</h3>
      {setup.arts && <p>{t('practice.artsRule')}</p>}
      <p>{t(`notices.${setup.formation ?? 'peacock'}`)}</p>
      {setup.bond && (
        <p>
          {BONDS[setup.bond].pair.map((id) => t(`gifts.${id}`)).join(' + ')} · {t(`gifts.${setup.bond}`)}
        </p>
      )}
      {setup.blade !== 'standard' && (
        <p>
          <span lang="vi">{RELICS[setup.blade].name}</span> · {t(`notices.${setup.blade}Awake`)}
        </p>
      )}
      <div className="settings__line">
        <Button onClick={() => notify(t(savePlan(setup) ? 'practice.saved' : 'practice.unsaved'))}>{t('practice.save')}</Button>
        <Button onClick={load}>{t('practice.load')}</Button>
      </div>
      <p role="status">{message}</p>
      <Loadouts game={game} setup={setup} set={set} />
    </section>
  );
}

/** Lord after lord, on one life. */
export function Rushes({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const kept = useHud((s) => s.tower.state === 'kept');
  return (
    <>
      <section className="settings__part">
        <h3 className="menu__label">{t('practice.expedition')}</h3>
        <p>
          {t('practice.expeditionText')} {t(kept ? 'practice.expeditionKept' : 'practice.expeditionHere')}
        </p>
        <Button onClick={() => game.startRush('expedition')}>{t('practice.startExpedition')}</Button>
      </section>
      <section className="settings__part">
        <h3 className="menu__label">{t('practice.rush')}</h3>
        <p className="settings__hint">
          {t('practice.rushText')} {t(kept ? 'practice.rushKept' : 'practice.rushHere')}
        </p>
        <Button onClick={() => game.startRush()}>{t('practice.startRush')}</Button>
        <p>{t('practice.apart')}</p>
        <div className="settings__line">
          <Button onClick={() => game.startRush('attrition')}>{t('practice.attrition')}</Button>
          <Button onClick={() => game.startRush('glass')}>{t('practice.glass')}</Button>
        </div>
      </section>
    </>
  );
}

/** The same practice for somebody else: the setup and a run of its own, in one line to pass on. */
function Challenge({ game, setup }: { game: GameCommands; setup: Practice }) {
  const t = useT('tower');
  const [code, write] = useState('');
  const [status, say] = useState('');
  const make = () => {
    write(encode({ ...setup, seed: 1 + Math.floor(Math.random() * 65535) }, RULES));
    say(t('practice.made'));
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      say(t('practice.copied'));
    } catch {
      say(t('practice.copyIt'));
    }
  };
  const join = () => {
    const plan = decode(code, RULES);
    if (plan) game.practice(plan);
    else say(t('practice.badCode'));
  };
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('practice.challenge')}</h3>
      <p>{t('practice.challengeText')}</p>
      <input
        aria-label={t('practice.code')}
        className="sandbox__code"
        maxLength={96}
        value={code}
        onChange={(event) => {
          write(event.target.value);
          say('');
        }}
        onFocus={(event) => event.target.select()}
      />
      <div className="settings__line">
        <Button onClick={make}>{t('practice.make')}</Button>
        <Button onClick={() => void copy()}>{t('practice.copy')}</Button>
        <Button onClick={join}>{t('practice.join')}</Button>
      </div>
      <p role="status">{status}</p>
    </section>
  );
}

function Benchmark({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const measure = (wave: number) => game.practice({ wave, blade: 'standard', biome: 'spring', safe: true, diagnostics: true, benchmark: true });
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('practice.device')}</h3>
      <p>{t('practice.deviceText')}</p>
      <div className="settings__line">
        {MEASURED.map((wave) => (
          <Button key={wave} onClick={() => measure(wave)}>
            {t('practice.floor', { floor: wave })}
          </Button>
        ))}
      </div>
    </section>
  );
}

/** All of the sandbox but its title and its buttons. Under what he means to practise there is room for the button that begins it. */
export function SandboxParts({ game, setup, set, children }: SetupProps & { game: GameCommands; children?: ReactNode }) {
  const t = useT('tower');
  const school = schoolEnabled();
  const toSchool = () => {
    const title = document.getElementById('school-title');
    const control = title?.parentElement?.querySelector('summary') ?? title;
    control?.focus({ preventScroll: true });
    title?.scrollIntoView({ block: 'start' });
  };
  return (
    <>
      <section className="settings__part">
        <p className="settings__label">{t('practice.about')}</p>
        <SwordOnly fight />
        {school && (
          <button type="button" className="school-link" onClick={toSchool}>
            {t('practice.toSchool')}
          </button>
        )}
      </section>
      {game.startWorkshop && <WorkshopDoor game={game} />}
      <Rows setup={setup} set={set} />
      {children}
      <Codex game={game} setup={setup} set={set} />
      {school && <School game={game} biome={setup.biome} />}
      <Rushes game={game} />
      <Challenge game={game} setup={setup} />
      <Benchmark game={game} />
      <p className="settings__hint">{t('practice.notes')}</p>
    </>
  );
}

export function Sandbox({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const begin = useRef<HTMLButtonElement>(null);
  const [setup, set] = useSetup();
  useFocusWhen(open, begin);
  return (
    <Menu className="settings sandbox" labelledBy="practice-title" open={open} modal>
      <div className="settings__sheet">
        <h2 id="practice-title" className="menu__title display">
          {t('practice.title')}
        </h2>
        <div className="settings__list" tabIndex={0}>
          <SandboxParts game={game} setup={setup} set={set} />
        </div>
        <div className="settings__foot">
          <Button ref={begin} primary onClick={() => game.practice(setup)}>
            {t('practice.begin')}
          </Button>
          <Button hint={touch ? undefined : 'Esc'} onClick={() => game.showSandbox(false)}>
            {t('common.back')}
          </Button>
        </div>
      </div>
    </Menu>
  );
}

/** What a run in the school brought him. */
function SchoolResult({ over }: { over: boolean }) {
  const t = useT('tower');
  const result = useHud((s) => s.schoolResult);
  if (!result) return <p className="practice-result">{t('practice.lost')}</p>;
  const { gained, wave, kills, finishers, cancels, perfects, flanks, breaks } = result;
  return (
    <p className="practice-result">
      {t('practice.gained', { when: t(over ? 'practice.earned' : 'practice.onExit'), xp: gained, floor: wave, kills })}
      <br />
      {t('practice.finishers', { finishers, cancels, perfects })}
      <br />
      {t('practice.flanks', { flanks, breaks })}
    </p>
  );
}

export function PracticeResult({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const note = useHud((s) => s.benchNote);
  const sample = useHud((s) => s.sample);
  const practice = useHud((s) => s.practice);
  const paused = useHud((s) => s.screen === 'paused');
  if (!practice || !sample) return null;
  if (practice.school) return <SchoolResult over={!paused} />;
  const tenths = (value: number | null) => (value === null ? '–' : pointed(t, String(value)));
  const lines = [
    t('practice.took', { took: practice.safe ? t('practice.safe') : t('practice.hits', { hits: sample.hits }), frames: sample.frames }),
    `${t('practice.fps', { fps: tenths(sample.fps) })} · ${sample.low === null ? t('practice.fewFrames') : t('practice.low', { low: tenths(sample.low), p99: tenths(sample.p99ms) })}`,
  ];
  if (practice.pattern) {
    lines.push(t('practice.responses', { pattern: t(`short.${practice.pattern}`), reactions: sample.reactions, warnings: sample.warnings, ms: sample.reactionMs ?? '–' }));
  }
  lines.push(t('practice.parries', { parries: sample.parries, attempts: sample.attempts }), sample.feedback || t('practice.tip'));
  if (practice.benchmark) lines.unshift(inWords(t, note ?? t('practice.measuring')));
  return (
    <p className="practice-result">
      {lines.map((line, i) => (
        <span key={i} className="practice-result__line">
          {line}
        </span>
      ))}
      {t('practice.dropped', { ticks: sample.droppedTicks })} ·{' '}
      <button type="button" onClick={() => game.exportBenchmark()}>
        {t('practice.export')}
      </button>
    </p>
  );
}
