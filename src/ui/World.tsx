import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { WorldApp } from '../engine/WorldApp';
import type { LoadedAssets } from '../render/assets';
import { PLAYER } from '../game/config';
import { expeditions } from '../world/runs';
import { bladeTier, current, level, thresholds, familyName } from '../world/build';
import { HZ, type Frame, type Signal } from '../world/protocol';
import { distance, marks, places, toward } from '../world/shore';
import { useFocusWhen, useMediaQuery } from './hooks';
import { Ability, FanRail, Slot } from './hud/Arsenal';
import { AutoSlashToggle } from './hud/QuickControls';
import { HealthBar, SwordGauge } from './hud/Vitals';
import { ActionHint, Button } from './parts/Button';
import { ControlList } from './parts/ControlList';
import { Icon } from './parts/icons';
import { Meter } from './parts/Meter';
import { LoadingBar } from './screens/Loading';
import { Menu } from './screens/Menu';
import { useHud } from './store';
import { RotateTip } from './touch/RotateTip';
import { Stick, TouchButton } from './touch/TouchControls';
import { exit, worldControls } from './WorldEntry';
import { direction, quest, wardenStatus } from '../world/route';
import { Forge, gateText, localActions, MapPanel, Party, type Team } from './WorldPanels';
import { forms as lessons } from '../world/teaching';
import { enabled } from '../world/journey';
import { profile, xpText } from '../world/progression';
import { chapters, WorldAdventure, type Page } from './WorldAdventure';
import { WorldJournal } from './WorldJournal';
import '../styles/world.css';

type Panel = Page | 'near' | 'map' | 'party' | 'forge' | 'help' | 'journal' | '';

function Sheet({
  title,
  children,
  close,
  touch,
  notice,
  paused,
}: {
  title: string;
  children: ReactNode;
  close?: () => void;
  touch: boolean;
  notice?: string;
  paused?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useFocusWhen(!paused, ref);
  return (
    <Menu ref={ref} className="settings world-panel" open={!paused} modal labelledBy="world-title">
      <div className="settings__sheet">
        <header className="world-panel__heading">
          <h2 className="menu__title display" id="world-title">
            {title}
          </h2>
          <span role="status">{notice}</span>
        </header>
        <div className="settings__list" tabIndex={0}>
          <div className="settings__part">{children}</div>
        </div>
        <div className="settings__foot">
          {close ? (
            <Button hint={touch ? undefined : 'Esc'} onClick={close}>
              Đóng
            </Button>
          ) : (
            <Button onClick={exit}>Về sân hồ</Button>
          )}
        </div>
      </div>
    </Menu>
  );
}

const dashReady = (f: Frame) => Math.max(0, 1 - f.dash / Math.round((f.duel ? 3 : PLAYER.dashCooldown) * HZ));
const volleyReady = (f: Frame) => Math.max(0, 1 - f.cast / ((f.duel ? 4 : 3.5) * HZ));

export default function World({ assets }: { assets: LoadedAssets }) {
  const [forgeTab, setForgeTab] = useState('Kiếm kỹ');
  const portrait = useMediaQuery('(orientation: portrait)');
  const touchDevice = useMediaQuery('(pointer: coarse)');
  const pad = useHud((s) => s.pad);
  const touch = touchDevice && !pad;
  const warning = useHud((s) => s.settings.warning);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    app = useRef<WorldApp | null>(null);
  const [progress, load] = useState(0);
  const [lost, graphics] = useState(false);
  const [status, setStatus] = useState(''),
    [notice, tell] = useState(''),
    [blocked, block] = useState('');
  const [menu, setMenu] = useState<Panel>(''),
    [goal, pin] = useState(''),
    [team, setTeam] = useState<Team>();
  const trail = useRef<{ page: Panel; top: number; focus: number }[]>([]);
  const [, refresh] = useState(0);
  const hot = useRef<(k: string) => void>(() => {});
  const timer = useRef(0);
  const [hall, setHall] = useState<import('../world/community').HallView>();
  const [ping, setPing] = useState<Signal>();
  const signalTimer = useRef(0);
  const first = useRef<{ xp: number; ash: number; at: number; realm?: string } | null>(null);
  function toast(s: string) {
    tell(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(''), 3500);
  }
  useEffect(() => {
    let disposed = false;
    const engine = new WorldApp(
      host.current!,
      (m) => {
        if (m.op === 'hall') setHall(m.view);
        if (m.op === 'blocked') block(m.message);
        if (m.op === 'welcome') {
          block('');
          setHall(undefined);
          first.current ??= { xp: m.hero.xp, ash: m.hero.ash, at: Date.now(), realm: profile(m.hero)?.title };
          if (m.receipt) toast('Lần lưu gần nhất · ' + m.receipt);
        }
        if (m.op === 'hero' || m.op === 'notice') toast(m.message);
        if (m.op === 'team') {
          setTeam(m);
          if (m.ping) {
            setPing(m.ping);
            toast(m.ping.text);
            clearTimeout(signalTimer.current);
            signalTimer.current = window.setTimeout(() => setPing(undefined), 12000);
          } else if (m.members.length <= 1) setPing(undefined);
        }
        if (m.op === 'frame') refresh((t) => t + 1);
      },
      setStatus,
      (k) => hot.current(k),
    );
    app.current = engine;
    void engine
      .start(
        assets,
        (n) => {
          if (!disposed) load(Math.min(0.99, n));
        },
        graphics,
      )
      .then(() => {
        if (!disposed) {
          load(1);
          engine.join();
        }
      })
      .catch(() => {
        if (!disposed) block('Không tải được cảnh. Kiểm tra WebGL 2 rồi tải lại.');
      });
    return () => {
      disposed = true;
      clearTimeout(timer.current);
      clearTimeout(signalTimer.current);
      engine.dispose();
      app.current = null;
    };
  }, [assets]);
  const game = app.current,
    link = game?.link,
    hero = link?.hero,
    frame = link?.frame,
    self = link?.actors.get(link.me);
  const send = (s: string) => {
    if (!status && !lost) link?.action(s);
  };
  function panel(value: Panel) {
    trail.current = [];
    const next = value === menu ? '' : value;
    if (next) tell('');
    if (game) game.menu = !!next || !!frame?.dead;
    setMenu(next);
  }
  function openPage(page: Page | 'forge') {
    const list = document.querySelector<HTMLElement>('.world-panel .settings__list');
    trail.current.push({
      page: menu,
      top: list?.scrollTop ?? 0,
      focus: list ? [...list.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement) : -1,
    });
    tell('');
    if (game) game.menu = true;
    setMenu(page);
  }
  function back() {
    const last = trail.current.pop();
    if (!last?.page) return panel('');
    setMenu(last.page);
    tell('');
    requestAnimationFrame(() => {
      const list = document.querySelector<HTMLElement>('.world-panel .settings__list');
      if (!list) return;
      list.scrollTop = last.top;
      list.querySelectorAll('button')[last.focus]?.focus({ preventScroll: true });
    });
  }
  const fields = hero && frame && self ? { hero, frame, self, send } : null;
  const run = frame?.run,
    duel = frame?.duel,
    practice = frame?.practice;
  useLayoutEffect(() => {
    if (run || duel || practice) {
      trail.current = [];
      setMenu('');
      tell('');
    }
  }, [run?.boss, duel?.id, practice?.id]);
  const nearby = practice || duel || run || frame?.lobby ? [] : fields ? localActions(fields) : [];
  const actions: [string, string][] = run?.choice
    ? [
        ['run:boat', 'Giữ thuyền'],
        ['run:bell', 'Phá chuông'],
      ]
    : practice?.demo
      ? [['study:try', 'Tự thử']]
      : frame?.lobby
        ? [['runs', 'Xác nhận nhóm']]
        : hero?.journey?.active && nearby.length > 1
          ? [['near', nearby[0][0] === 'train' ? 'Hình nhân' : nearby[0][1] + '…']]
          : nearby;
  // A dungeon and the teacher's demonstration ask their one question in the middle of a fight.
  const offered = !frame?.combat || !!run || !!practice?.demo;
  const gathering =
    team &&
    team.members.length > 1 &&
    (team.members[0].id !== self?.id ||
      team.members.some((m) => m.area !== frame?.area || m.online === false || (m.boat && m.boat !== 'ready')));
  function interact(arg: string) {
    if (arg === 'near') return panel('near');
    if (menu === 'near' && !Object.hasOwn(chapters, arg)) panel('');
    if (Object.hasOwn(chapters, arg)) openPage(arg as Page);
    else if (arg === 'open') panel('forge');
    else if (arg === 'travel' && gathering) panel('party');
    else send(arg);
  }
  hot.current = (k) => {
    if (!game || !frame || lost || blocked || status) return;
    if (frame.dead) {
      if (menu && k === 'Escape') panel('');
      return;
    }
    if (k === 'mute') {
      game.mute = !game.mute;
      refresh((t) => t + 1);
      return;
    }
    if (k === 'Escape') return menu ? back() : panel('help');
    if (k === 'interact' && actions[0] && !menu && offered && self?.hp) interact(actions[0][0]);
    if (k === 'map' || k === 'forge' || k === 'party') panel(k);
  };
  const [target, task] = fields ? quest(fields.hero, fields.frame, fields.self) : ['', ''];
  const manual = frame && Object.hasOwn(marks(frame.area), goal);
  const trip = frame?.trip;
  const pinId = trip ? (trip.state === 'về bến' ? 'dock' : 'camp' + trip.camp) : frame?.walking || (manual ? goal : target);
  const dest = frame && self ? direction(frame, pinId, self) : null;
  const atDestination = !!(self && dest && distance(self, dest) < 2);
  const reachedPin = !!(manual && frame && self && distance(self, marks(frame.area)[goal]) < 2);
  const campWait = pinId.startsWith('camp') ? frame?.campWait?.[Number(pinId.slice(4))] : 0;
  const area = frame?.area;
  useEffect(() => {
    if (area) {
      pin('');
      setPing(undefined);
    }
  }, [area]);
  useEffect(() => {
    if (reachedPin && !campWait) pin('');
  }, [reachedPin, campWait]);
  useEffect(() => {
    if (game && pinId) {
      game.goal = pinId;
      game.link.action('goal:' + pinId);
    }
  }, [game, pinId, area]);
  useFocusWhen(!menu && !!fields, root);
  const actors = link ? [...link.actors.values()] : [];
  const martial = hero && profile(hero);
  const rank = hero ? level(hero.xp) : 1;
  const prev = thresholds[rank - 1],
    next = thresholds[rank];
  const xp = hero && next ? (hero.xp - prev) / (next - prev) : 1;
  const gate = frame?.area === 'shore' && self && distance(self, places.gate) < 25;
  const foes = run ? actors.filter((a) => a.kind !== 'ronin') : [];
  const guardian = duel
    ? actors.find((a) => duel.opponents.includes(a.id) && a.hp > 0)
    : run
      ? foes[0]
      : self && actors.find((a) => a.kind === 'warden' && distance(a, self) < 24);
  const challenge = frame?.warden && 'count' in frame.warden ? frame.warden : undefined;
  const waiting =
    frame?.warden && 'wait' in frame.warden && (pinId === 'boss' || (self && distance(self, places.boss) < 12));
  const modal = !!menu || !!frame?.dead || lost || !!blocked || !!status;
  const ready = !!fields;
  // Input must be active on the first visible HUD frame, including after a reconnect.
  useLayoutEffect(() => {
    if (game) game.menu = !ready || modal;
  }, [game, modal, ready]);
  return (
    <main lang="vi">
      <div className="stage world-stage" ref={host} />
      <div className="ui world" data-touch={touch} data-pad={pad ?? undefined} data-warning={warning}>
        {lost ? (
          <div className="failure" role="alert">
            <h1 className="failure__title display">Đang khôi phục hình ảnh</h1>
            <p className="failure__message">Thế giới vẫn tiếp diễn. Bạn sẽ trở lại ngay khi hình ảnh sẵn sàng.</p>
            <Button primary onClick={() => location.reload()}>
              Tải lại
            </Button>
          </div>
        ) : blocked ? (
          <Sheet title="Bến Đèn" touch={touch}>
            <p>{blocked}</p>
            {!blocked.includes('tab') && (
              <Button primary onClick={() => location.assign(location.pathname + '?world')}>
                Vào lại
              </Button>
            )}
            {blocked.includes('tab') && (
              <Button
                primary
                onClick={() => {
                  block('');
                  game?.join(true);
                }}
              >
                Tiếp quản phiên
              </Button>
            )}
          </Sheet>
        ) : !fields || !game || !frame || !self || !hero ? (
          <LoadingBar progress={progress} vi />
        ) : (
          <>
            <div
              ref={root}
              className="hud"
              role="region"
              aria-label="Thế giới mở"
              inert={modal}
              aria-hidden={modal || undefined}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="hud__top">
                <div className="hud__status">
                  <section className="wave">
                    <p className="wave__title display">
                      {practice
                        ? lessons[practice.step]
                        : duel
                          ? duel.war
                            ? 'Giữ đèn'
                            : 'Tỉ thí'
                          : run
                            ? expeditions[run.kind].name
                            : frame.area === 'shore'
                              ? 'Bến Đèn'
                              : 'Băng Hồ'}
                    </p>
                    <ol className="wave__marks" aria-label={martial?.title ?? 'Cấp ' + rank}>
                      {(martial ? (martial.final ? [0] : [0, 1, 2]) : thresholds).map((t, i) => (
                        <li
                          key={t}
                          className={
                            'wave__mark wave__mark--' +
                            (martial?.waiting || martial?.final || i < (martial?.phase ?? rank - 1)
                              ? 'done'
                              : i === (martial?.phase ?? rank - 1)
                                ? 'now'
                                : 'ahead')
                          }
                        />
                      ))}
                    </ol>
                    {practice ? (
                      <button className="wave__detail world-track" onClick={() => send('study:stop')}>
                        <span>{practice.left} giây</span>
                        <span>{practice.demo ? 'Thôi xem' : 'Trả kiếm'}</span>
                      </button>
                    ) : duel ? (
                      <button className="wave__detail world-track" onClick={() => openPage('versus')}>
                        <span>
                          {duel.count
                            ? 'Chuẩn bị · ' + duel.count
                            : Math.floor(duel.left / 60) + '′' + String(duel.left % 60).padStart(2, '0')}
                        </span>
                        <span>{duel.count ? 'Hủy' : 'Rút'}</span>
                      </button>
                    ) : run ? (
                      <button className="wave__detail world-track" onClick={() => openPage('runs')}>
                        <span className="wave__season display-italic">
                          Ải {run.step + 1} · {Math.floor(run.seconds / 60)}′{String(run.seconds % 60).padStart(2, '0')}
                        </span>
                        <span>Rời ải</span>
                      </button>
                    ) : (
                      dest && (
                        <button
                          className="wave__detail world-track"
                          onClick={() => (frame.walking || trip ? send('halt') : panel('map'))}
                        >
                          <span className="wave__season display-italic">
                            {trip
                              ? 'Tự săn · ' +
                                (trip.state === 'về bến'
                                  ? 'Về bến'
                                  : (trip.camp < 6 ? 'Trúc ' : 'Chuông ') + ((trip.camp % 6) + 1)) +
                                ' · ' +
                                Math.ceil(trip.seconds / 60) +
                                '′'
                              : dest.label}
                          </span>
                          <span>
                            {frame.walking || trip ? (
                              'Dừng'
                            ) : atDestination ? (
                              'Đã đến'
                            ) : (
                              <>
                                <i style={{ transform: 'rotate(' + (-toward(self, dest) + Math.PI) + 'rad)' }}>↑</i>{' '}
                                {Math.ceil(distance(self, dest))} m
                              </>
                            )}
                          </span>
                        </button>
                      )
                    )}
                  </section>
                  <section className="rank">
                    <p className="rank__title">
                      <button
                        className="rank__name display"
                        title="Nhân vật"
                        aria-label={'Nhân vật · ' + hero.name + (martial ? ' · ' + martial.title : '')}
                        onClick={() => panel('journal')}
                      >
                        {hero.name}
                      </button>
                      <span className="rank__meaning display-italic">{martial?.name ?? 'Cấp ' + rank}</span>
                    </p>
                    <Meter
                      label={martial ? 'Tu vi' : 'Kinh nghiệm'}
                      className="meter--thin"
                      value={martial?.ratio ?? xp}
                      text={martial?.meter ?? hero.xp + ' XP'}
                    />
                    <p className="rank__goal">
                      {practice?.demo
                        ? 'Thầy Giang đang diễn'
                        : practice
                          ? practice.response
                            ? practice.step === 1
                              ? 'Phóng kiếm ngay'
                              : 'Chém · ' + practice.progress + '/3'
                            : practice.step === 1
                              ? 'Lướt sát nhịp cuối'
                              : 'Đỡ sát nhịp cuối'
                        : duel
                          ? duel.respawn
                            ? 'Hồi sinh sau ' + duel.respawn + ' giây'
                            : duel.protection
                              ? 'Bảo hộ · ' + duel.protection + ' giây'
                              : 'Bên ' + (duel.side + 1) + ' · ' + duel.score.join(' – ')
                          : frame.challenge?.from
                            ? 'Có lời mời tỉ thí'
                            : run
                              ? self.hp
                                ? run.shield
                                  ? 'Phá thế · ' + run.alive + ' người'
                                  : 'Tấn công · ' + run.alive + ' người'
                                : 'Đã gục · Chờ đồng đội'
                              : waiting && !frame.combat
                                ? 'Thạch Vệ · ' + wardenStatus(frame.warden)
                                : campWait && !frame.combat && !gate
                                  ? 'Bãi hồi sau khoảng ' + campWait + ' giây'
                                  : frame.ward
                                    ? 'Trấn Lộ · ' +
                                      Math.ceil(frame.ward.left / HZ) +
                                      ' giây · ' +
                                      Math.ceil(distance(self, frame.ward)) +
                                      ' m'
                                    : (frame.petHint ?? task)}
                    </p>
                    <p className="rank__power">
                      {xpText(hero.ash)} tro　·　{xpText(hero.seals)} ấn
                    </p>
                  </section>
                </div>
                {guardian && (
                  <section className="boss">
                    <h2 className="boss__name display">{duel ? guardian.name : (run?.boss ?? 'Thạch Vệ')}</h2>
                    <div className="boss__health">
                      <Meter
                        label={duel ? guardian.name : (run?.boss ?? 'Thạch Vệ')}
                        className="meter--boss"
                        value={guardian.hp / guardian.max}
                        text={String(guardian.hp)}
                        trail
                      />
                    </div>
                    <p className="boss__line">
                      {duel
                        ? duel.count
                          ? 'Bắt đầu sau ' + duel.count + ' giây'
                          : duel.war
                            ? 'Giữ đèn · ' + duel.score.join(' – ')
                            : 'Đỡ khi đường kiếm khép lại'
                        : run
                          ? run.hint
                          : challenge && !challenge.joined
                            ? wardenStatus(challenge)
                            : challenge?.untouched
                              ? 'Chưa trúng đòn · Đỡ hoặc lướt'
                              : 'Đỡ nhát quét hoặc lướt ra sau lưng'}
                    </p>
                  </section>
                )}
                {gate && (
                  <section className="boss">
                    <h2 className="boss__name display">Quỷ Môn</h2>
                    {frame.gate.phase === 'fight' && (
                      <div className="boss__health">
                        <Meter
                          label="Quỷ Môn"
                          className="meter--boss"
                          value={frame.gate.hp / frame.gate.max}
                          text={String(frame.gate.hp)}
                          trail
                        />
                      </div>
                    )}
                    <p className="boss__line">
                      {gateText(frame)}
                      {frame.gate.phase === 'fight' &&
                        ' · Ấn ' +
                          frame.gate.layer +
                          '/3 · ' +
                          (frame.gate.open ? 'Mở' : 'Khóa ' + frame.gate.cracks + '/4') +
                          (frame.gate.creditLeft === 0 ? ' · Hết hạn ' : frame.gate.recorded ? ' · ✓ Công ' : ' · Công ') +
                          Math.min(3, frame.gate.credit) +
                          '/3'}
                    </p>
                  </section>
                )}
                <nav className="quick" aria-label="Điều khiển">
                  <div className="quick__row">
                    {!practice && <AutoSlashToggle vi on={frame.auto} onToggle={() => game.input.press('toggleAuto')} />}
                    <button
                      className="tool"
                      aria-label="Âm thanh"
                      title="Âm thanh (M)"
                      aria-pressed={!game.mute}
                      onClick={() => hot.current('mute')}
                    >
                      <Icon name={game.mute ? 'silence' : 'sound'} />
                    </button>
                    <button className="tool" aria-label="Trình đơn" title="Trình đơn (Esc)" onClick={() => panel('help')}>
                      <Icon name="settings" />
                    </button>
                  </div>
                  <div className="quick__row">
                    <button className="tool" title="Kiếm phổ" aria-label="Kiếm phổ" onClick={() => panel('forge')}>
                      <Icon name="slash" />
                    </button>
                    <button className="tool" title="Bản đồ" aria-label="Bản đồ" onClick={() => panel('map')}>
                      <Icon name="map" />
                    </button>
                    <button
                      className="tool"
                      title="Đồng hành"
                      aria-label="Đồng hành"
                      aria-pressed={!!team?.invite}
                      onClick={() => panel('party')}
                    >
                      <Icon name="party" />
                    </button>
                  </div>
                  <button className="world-count" onClick={() => panel('party')}>
                    {hero.journey?.wallet?.deal ? 'Trao tay' : team?.invite ? 'Có lời mời' : frame.online + ' người'}
                    {team && team.members.length > 1 ? ' · Đội ' + team.members.length + '/4' : ''}
                  </button>
                </nav>
                {notice && !modal && (
                  <div className="notes" role="status">
                    <div className="note" key={notice} style={{ animationDuration: '3.5s' }}>
                      <span className="note__sub">{notice}</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="hud__bottom">
                <section className="vitals">
                  <HealthBar hp={self.hp} max={self.max} />
                  {duel ? (
                    <div className="souls">
                      <Meter
                        label="Phi kiếm"
                        className="meter--souls"
                        value={volleyReady(frame)}
                        text={familyName[duel.blade]}
                      />
                      <span>{familyName[duel.blade]}</span>
                      <span />
                      <span>{frame.cast ? Math.ceil(frame.cast / HZ) + ' giây' : 'Sẵn sàng'}</span>
                    </div>
                  ) : (
                    <>
                      <div className="souls">
                        <Meter
                          label="Hồn"
                          className="meter--souls"
                          value={frame.souls >= 48 ? 1 : (frame.souls % 12) / 12}
                          text={frame.souls + ' hồn'}
                        />
                        <span>
                          {frame.souls} {frame.souls < 48 && '/ ' + (Math.floor(frame.souls / 12) + 1) * 12} hồn
                        </span>
                        <span />
                        <span>
                          {frame.held
                            ? 'Luyện đỡ'
                            : frame.still
                              ? 'Tĩnh Thủy'
                              : frame.guard
                                ? 'Focus'
                                : (martial?.meter ?? hero.xp + (next ? ' / ' + next : '') + ' XP')}
                        </span>
                      </div>
                      <SwordGauge label="Tư thế" value={(frame.poise ?? 100) / 100} />
                    </>
                  )}
                </section>
                <section className="arsenal">
                  {!touch && (
                    <Ability label="Lướt" action="dash" pad="south" ready={dashReady(frame)} className="ability--dash" />
                  )}
                  <div className="fan">
                    <FanRail ready={volleyReady(frame)} />
                    <ol aria-label="Phi kiếm">
                      {(duel ? [duel.blade] : practice ? (['slash', 'crush'] as const) : current(hero).pair).map(
                        (family, i) => (
                          <Slot
                            key={family}
                            index={i + 2}
                            answers={false}
                            blade={{
                              archetype: family,
                              tier: bladeTier(frame.souls, i),
                              id: i,
                              phase: 'orbit',
                            }}
                          />
                        ),
                      )}
                    </ol>
                    {!touch && (
                      <div className="formation">
                        <ActionHint action="slash" pad="west" />
                        Chém / Đỡ
                      </div>
                    )}
                  </div>
                  {!touch && (
                    <Ability
                      label="Phi kiếm"
                      action="volley"
                      pad="r1"
                      ready={volleyReady(frame)}
                      className="ability--volley"
                    />
                  )}
                </section>
              </div>
              {!!actions.length && offered && self.hp > 0 && (
                <div className="world-actions">
                  {actions.map(([id, name], i) => (
                    <button className="button display" key={id} onClick={() => interact(id)}>
                      {id === 'travel' && gathering ? 'Tập hợp nhóm' : name}
                      {i === 0 && !touch && <ActionHint action="formation" pad="east" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {touch && <RotateTip vi hidden={modal} />}
            {!modal && touch && (
              <div className="touch" key={String(portrait)}>
                <Stick input={game.input} />
                <div className="touch__buttons" role="group" aria-label="Tác chiến">
                  <TouchButton icon="map" className="thumb--formation" onPress={() => panel('map')}>
                    Bản đồ
                  </TouchButton>
                  <TouchButton icon="slash" className="thumb--slash" onPress={() => game.input.press('slash')}>
                    Chém
                  </TouchButton>
                  <TouchButton
                    icon="volley"
                    className="thumb--volley"
                    ready={volleyReady(frame)}
                    onPress={() => game.input.press('volley')}
                  >
                    Phi kiếm
                  </TouchButton>
                  <TouchButton
                    icon="dash"
                    className="thumb--dash"
                    ready={dashReady(frame)}
                    onPress={() => game.input.press('dash')}
                  >
                    Lướt
                  </TouchButton>
                </div>
              </div>
            )}
            {menu ? (
              <Sheet
                key={menu}
                touch={touch}
                paused={!!status}
                notice={frame.dead ? 'Đã gục · Đóng để hồi sinh' : menu === 'map' && notice === ping?.text ? '' : notice}
                title={
                  {
                    ...chapters,
                    near: 'Tương tác',
                    forge: 'Kiếm phổ',
                    map: frame.area === 'shore' ? 'Bến Đèn' : 'Băng Hồ',
                    party: 'Đồng hành',
                    help: 'Thế giới mở',
                    journal: 'Nhân vật',
                  }[menu]
                }
                close={back}
              >
                {Object.hasOwn(chapters, menu) && (
                  <WorldAdventure
                    hall={hall}
                    {...fields}
                    page={menu as Page}
                    open={openPage}
                    track={(id) => {
                      pin(id);
                      panel('');
                    }}
                  />
                )}
                {menu === 'near' &&
                  (nearby.length ? (
                    nearby.map(([id, name]) => (
                      <Button key={id} onClick={() => interact(id)}>
                        {name}
                      </Button>
                    ))
                  ) : (
                    <p>Đã rời vị trí tương tác.</p>
                  ))}
                {menu === 'forge' && <Forge {...fields} open={openPage} tab={forgeTab} setTab={setForgeTab} />}
                {menu === 'journal' && (
                  <WorldJournal
                    hero={hero}
                    first={first.current}
                    paths={
                      martial && (
                        <div className="world-row">
                          <Button onClick={() => openPage('plan')}>Việc kế</Button>
                          <Button onClick={() => openPage('realm')}>Võ cảnh</Button>
                          {enabled(hero, 'story') && <Button onClick={() => openPage('story')}>Theo đuổi</Button>}
                          {enabled(hero, 'story') && hero.journey?.heritage && (
                            <Button onClick={() => openPage('memories')}>Hồi tưởng</Button>
                          )}
                          {enabled(hero, 'auto') && <Button onClick={() => openPage('hunt')}>Tự săn</Button>}
                          {enabled(hero, 'pets') && <Button onClick={() => openPage('stable')}>Thú</Button>}
                        </div>
                      )
                    }
                  />
                )}
                {menu === 'party' && (
                  <>
                    {!practice && !run && !duel && enabled(hero, 'teaching') && (
                      <Button onClick={() => openPage('teaching')}>
                        {hero.journey?.school?.received && !hero.journey.school.received.accepted
                          ? 'Có bài mới'
                          : 'Truyền dạy'}
                      </Button>
                    )}
                    {!run && enabled(hero, 'pvp') && <Button onClick={() => openPage('versus')}>Tranh đèn</Button>}
                    {!duel && !run && enabled(hero, 'market') && <Button onClick={() => openPage('market')}>Chợ bến</Button>}
                    {!duel && !run && hero.journey?.active && hero.journey.friends && (
                      <Button onClick={() => openPage('community')}>Nhà đèn</Button>
                    )}
                    {!duel && enabled(hero, 'runs') && (
                      <Button onClick={() => openPage('runs')}>
                        {run ? 'Phụ bản' : frame.lobby ? 'Xác nhận nhóm' : 'Tìm nhóm'}
                      </Button>
                    )}
                    {!duel && !run && (
                      <Party
                        team={team}
                        hero={hero}
                        self={self}
                        actors={actors}
                        area={frame.area}
                        salute={
                          frame.combat
                            ? undefined
                            : () => {
                                panel('');
                                send('salute');
                              }
                        }
                        track={() => {
                          pin('ferry');
                          panel('');
                        }}
                        send={(s) => send('team:' + s)}
                      />
                    )}
                  </>
                )}
                {menu === 'map' && (
                  <MapPanel
                    open={openPage}
                    {...fields}
                    goal={pinId}
                    actors={actors}
                    team={team}
                    ping={ping}
                    pinned={!!manual}
                    go={(id) => {
                      pin(id);
                      panel('');
                      send('walk:' + id);
                    }}
                    select={(id) => {
                      pin(id === goal ? '' : id);
                      panel('');
                    }}
                  />
                )}
                {menu === 'help' && (
                  <>
                    <p>Thế giới vẫn tiếp diễn khi mở trình đơn.</p>
                    <div className="world-row">
                      <Button onClick={() => panel('map')}>Bản đồ</Button>
                      <Button onClick={() => panel('forge')}>Kiếm phổ</Button>
                      <Button onClick={() => panel('party')}>Đồng hành</Button>
                      <Button onClick={() => panel('journal')}>Nhân vật</Button>
                    </div>
                    <ControlList touch={touch} controls={worldControls} />
                    <h3 className="display">Chuyến đầu</h3>
                    <p>
                      Theo mũi tên đến bia đá phía tây bắc. Hạ 40 quái để chọn nhánh. Mỗi 5 quái cho ít nhất 1 tro. Tích 180{' '}
                      {martial ? 'tu vi' : 'XP'} và 36 tro để nối chiêu tại lò rèn.
                    </p>
                    <p>
                      Chém khi vòng đỏ khép lại để đỡ đòn. Về bến hoặc tử trận làm tan hồn đang mang. Bạn vẫn giữ{' '}
                      {martial ? 'tu vi' : 'XP'} và đồ đã cất.
                    </p>
                    <Button onClick={exit}>Về sân hồ</Button>
                  </>
                )}
              </Sheet>
            ) : (
              frame.dead > 0 && (
                <Sheet title="Hồn về bến" touch={touch} notice={notice} paused={!!status}>
                  <p>Vẫn giữ {martial ? 'tu vi' : 'XP'} và vật phẩm.</p>
                  {frame.dead > 1 ? (
                    <p>Hồi sinh sau {Math.ceil(frame.dead / HZ)} giây</p>
                  ) : (
                    <>
                      <Button primary onClick={() => send('revive')}>
                        Hồi sinh ở bến
                      </Button>
                      {hero.quests.includes('shrine') && frame.area === 'shore' && (
                        <Button onClick={() => send('stone')}>Về bia</Button>
                      )}
                    </>
                  )}
                </Sheet>
              )
            )}
          </>
        )}
        {status && (
          <aside className="world-message" role="status">
            {status}
            <Button onClick={exit}>Thoát</Button>
          </aside>
        )}
      </div>
    </main>
  );
}
