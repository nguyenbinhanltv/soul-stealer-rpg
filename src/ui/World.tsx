import { Activity, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Crew, Watch } from './WorldHub';
import { nextAtDock } from '../world/hub';
import { nameOfKey } from '../engine/keys';
import { WorldApp } from '../engine/WorldApp';
import type { LoadedAssets } from '../render/assets';
import { PLAYER } from '../game/config';
import { serverNow } from '../net/world';
import { expeditions, readyPrompt } from '../world/runs';
import { actionTip, nextSoul } from '../world/resources';
import { equippedArt } from '../world/arts';
import { bladeTier, current, level, thresholds, familyName, type Area, type Hero } from '../world/build';
import { HZ, type Frame, type Pose, type Signal } from '../world/protocol';
import { distance, marks, places, toward } from '../world/shore';
import { useFocusWhen, useKeyboardInset, useLinger, useMediaQuery } from './hooks';
import { Ability, FanRail, Slot } from './hud/Arsenal';
import { SystemGlyph } from './parts/SystemGlyph';
import { AutoSlashToggle } from './hud/QuickControls';
import { HealthBar, SwordGauge } from './hud/Vitals';
import { ActionHint, Button, KeyHint } from './parts/Button';
import { ControlList } from './parts/ControlList';
import { Icon, type IconName } from './parts/icons';
import { Mark } from './parts/Mark';
import { Meter } from './parts/Meter';
import { glance, Still } from './parts/Still';
import { looming, LOOT, Notes, PARTY, REFUSED, SAVED } from './notes';
import { isSaved, Pending } from './pending';
import { carry, heldLength, pinOf, settle } from './road';
import { begin, watchVisit, type Visit } from './visit';
import { LoadingBar } from './screens/Loading';
import { useHud } from './store';
import { RotateTip } from './touch/RotateTip';
import { Stick, TouchButton } from './touch/TouchControls';
import { controlsIn, exit, type Newcomer } from './WorldEntry';
import { Choosing } from './WorldCalling';
import { craftsmen, moves, type Calling } from '../world/callings';
import { direction, quest, wardenStatus } from '../world/route';
import { attacks } from '../world/warden';
import { gateContribution } from '../world/gate';
import { WorldGate } from './WorldGate';
import { Brush } from './parts/Brush';
import { forPin, Forge, gateText, localActions, MapPanel, Party, type Team } from './WorldPanels';
import { forms as lessons } from '../world/teaching';
import { enabled } from '../world/journey';
import { profile, reached, xpText } from '../world/progression';
import { voiceOf } from '../world/voice';
import { chapters, WorldAdventure, type Page } from './WorldAdventure';
import { WorldJournal } from './WorldJournal';
import { WorldSettings } from './WorldSettings';
import { Sheet, type Notice, type Stop } from './WorldSheet';
import '../styles/world.css';

type Panel = Page | 'near' | 'map' | 'party' | 'forge' | 'help' | 'journal' | 'settings';
const titles = {
  ...chapters,
  near: 'Tương tác',
  forge: 'Kiếm phổ',
  party: 'Đồng hành',
  help: 'Thế giới mở',
  journal: 'Nhân vật',
  settings: 'Cài đặt',
};
/** So many pages stay mounted on the way back, with their tabs and what was typed in them. */
const KEPT = 6;
/** As long as the sheet fades out. */
const LEAVING = 160;

/** Loading may never come to an end, so there is a way back after a while. */
function Arriving({ progress }: { progress: number }) {
  const [late, wait] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => wait(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <LoadingBar progress={progress} vi />
      {late && (
        <div className="world-retreat">
          <Button onClick={exit}>Về sân hồ</Button>
        </div>
      )}
    </>
  );
}

const dashReady = (f: Frame) => Math.max(0, 1 - f.dash / Math.round((f.duel ? 3 : PLAYER.dashCooldown) * HZ));
/** What the two buttons of a calling show. */
const BLOWS = { sword: ['slash', 'volley'], fist: ['fist', 'rush'], seal: ['brush', 'array'] } as const satisfies Record<Calling, readonly IconName[]>;

function fieldHint(state?: Extract<Frame['warden'], { count: number }>) {
  if (state && !state.joined) return wardenStatus(state);
  if (state?.move) return state.move === 'fan' ? 'Quét rộng · Lướt ra sau' : attacks.ring.tip;
  if (state?.opening) return 'Sơ hở · Đánh trả';
  if (state?.phase) return state.untouched ? 'Chưa trúng · Đỡ hoặc lướt' : 'Đỡ hoặc lướt ra sau';
  return state?.untouched ? 'Chưa trúng đòn · Đỡ hoặc lướt' : 'Đỡ nhát quét hoặc lướt ra sau lưng';
}

function GuardianHealth({ foe, name = foe.name, phase }: { foe: Pose; name?: string; phase?: 1 | 2 }) {
  return (
    <>
      <h2 className="boss__name display" data-phase={phase}>
        {phase && <Brush />}{name}{phase && (phase === 1 ? ' · I' : ' · II')}
      </h2>
      <div className="boss__health">
        <Meter label={name} className="meter--boss" value={foe.hp / foe.max} text={String(foe.hp)} trail />
      </div>
    </>
  );
}

export default function World({ assets, newcomer }: { assets: LoadedAssets; newcomer?: Newcomer }) {
  /** Before there is a fighter: the cards, or one calling tried at a dummy. */
  const [choice, choose] = useState<{ calling?: Calling; trying?: boolean } | undefined>(newcomer && {});
  const [forgeTab, setForgeTab] = useState('Kiếm kỹ');
  const portrait = useMediaQuery('(orientation: portrait)');
  const touchDevice = useMediaQuery('(pointer: coarse)');
  const pad = useHud((s) => s.pad);
  const touch = touchDevice && !pad;
  const large = useHud((s) => s.settings.largeText);
  const warning = useHud((s) => s.settings.warning);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    app = useRef<WorldApp | null>(null);
  const [progress, load] = useState(0);
  const [lost, graphics] = useState(false);
  const [status, setStatus] = useState(''),
    [notice, tell] = useState<Notice>(),
    [blocked, block] = useState('');
  const [pinned, setPin] = useState<{ area: Area; id: string }>(),
    [team, setTeam] = useState<Team>();
  const [trail, turn] = useState<Stop<Panel>[]>([]);
  const way = useRef(trail),
    steps = useRef(0);
  const at = trail.at(-1),
    menu = at?.page ?? '';
  const { shown: pages, leaving } = useLinger(trail.length ? trail : null, LEAVING);
  const pending = useRef(new Pending());
  const live = useRef<{ hero: Hero; frame: Frame; self: Pose; actors: Pose[] }>(undefined);
  const [, refresh] = useState(0);
  const hot = useRef<(k: string) => void>(() => {});
  const notes = useRef<Notes>(undefined);
  notes.current ??= new Notes(tell);
  const [hall, setHall] = useState<import('../world/community').HallView>();
  const [ping, setPing] = useState<Signal>();
  const signalTimer = useRef(0);
  const first = useRef<Visit | null>(null);
  const known = useRef<Hero>(undefined);
  useEffect(watchVisit, []);
  useKeyboardInset();
  useEffect(() => {
    let disposed = false;
    const toast = (text: string, weight: number) => notes.current!.add(voiceOf(app.current?.link.hero)(text), weight);
    const engine = new WorldApp(
      host.current!,
      (m) => {
        // What was asked for is worth more than what a fight brings in by itself.
        const asked = pending.current.busy(performance.now());
        if (['hall', 'hero', 'notice', 'welcome', 'blocked'].includes(m.op)) pending.current.settle();
        if (m.op === 'hall') setHall(m.view);
        if (m.op === 'blocked') block(m.message);
        if (m.op === 'welcome') {
          block('');
          // Whoever still chooses a calling plays without a server, and with somebody who is not kept.
          if (m.epoch) first.current ??= begin(m.me, m.hero, Date.now());
          if (m.receipt) toast('Lần lưu gần nhất · ' + m.receipt, LOOT);
        }
        if (m.op === 'hero') toast(m.message, asked ? SAVED : LOOT);
        if (m.op === 'hero' || (m.op === 'welcome' && m.epoch)) {
          const mark = reached(known.current, m.hero);
          known.current = m.hero;
          if (mark) toast(mark, SAVED);
        }
        if (m.op === 'notice') toast(m.message, m.refused ? REFUSED : SAVED);
        if (m.op === 'team') {
          setTeam(m);
          if (m.ping) {
            setPing(m.ping);
            toast(m.ping.text, PARTY);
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
          return newcomer ? engine.rehearse(...newcomer.callings) : engine.join();
        }
      })
      .catch(() => {
        if (!disposed) block('Không tải được cảnh. Kiểm tra WebGL 2 rồi tải lại.');
      });
    return () => {
      disposed = true;
      notes.current!.dispose();
      clearTimeout(signalTimer.current);
      engine.dispose();
      app.current = null;
    };
  }, [assets]);
  const game = app.current,
    link = game?.link,
    me = link?.frame && link.actors.get(link.me);
  if (link?.hero && link.frame && me)
    live.current = { hero: link.hero, frame: link.frame, self: me, actors: [...link.actors.values()] };
  // Between a lost connection and the next frame the last one stays, and with it whatever is open or typed.
  const stale = !!live.current && !me;
  const { hero, frame, self, actors = [] } = live.current ?? {};
  const area = frame?.area;
  const goal = pinned && pinned.area === area ? pinned.id : '';
  const sending = pending.current.sending(performance.now()),
    busy = !!sending;
  const send = (s: string) => {
    if (status || lost || stale || !pending.current.take(s, performance.now())) return;
    if (isSaved(s)) notes.current!.clear();
    link?.action(s);
    // The page that asked is locked in the same moment, not with the next frame.
    refresh((t) => t + 1);
  };
  function go(next: Stop<Panel>[]) {
    way.current = next;
    if (next.length) notes.current!.clear();
    if (game) game.menu = !!next.length || !!frame?.dead;
    turn(next);
  }
  const stop = (page: Panel, tab?: string): Stop<Panel> => ({ id: ++steps.current, page, tab, top: 0 });
  const panel = (value: Panel | '') => go(value && value !== way.current.at(-1)?.page ? [stop(value)] : []);
  const openPage = (page: Panel, tab?: string) => go([...way.current, stop(page, tab)]);
  const back = () => go(way.current.slice(0, -1));
  const fields = hero && frame && self ? { hero, frame, self, send, busy, sending } : null;
  const run = frame?.run,
    duel = frame?.duel,
    practice = frame?.practice;
  useLayoutEffect(() => {
    if (frame?.areaPreview && run) notes.current!.dismiss(voiceOf(hero)(readyPrompt(run.kind)));
    if (run || duel || practice) go([]);
  }, [run?.boss, duel?.id, practice?.id]);
  const [target, task] = fields ? quest(fields.hero, fields.frame, fields.self, serverNow()) : ['', ''];
  const manual = frame && Object.hasOwn(marks(frame.area), goal);
  const errand = !choice && hero && frame && self && nextAtDock(hero, frame, self, target, !!manual);
  const hasCrew = frame?.areaPreview && !duel && team && team.members.length > 1 && !stale;
  const nearby =
    practice || duel || run || frame?.lobby
      ? []
      : fields
        ? forPin(localActions(fields), manual ? goal : target, fields)
        : [];
  const actions: [string, string][] = run?.choice
    ? [
        ['run:boat', 'Giữ thuyền'],
        ['run:bell', 'Phá chuông'],
      ]
    : practice
      ? (practice.scene?.acts ?? (practice.demo ? [['study:try', 'Tự thử']] : []))
      : frame?.lobby
        ? [['runs', frame.lobby.search ? 'Đang tìm nhóm' : 'Xác nhận nhóm']]
        : hero?.journey?.active && nearby.length > 1
          ? [['near', nearby[0][0] === 'train' ? 'Hình nhân' : nearby[0][1] + '…']]
          : nearby;
  // A dungeon and the teacher's demonstration ask their one question in the middle of a fight.
  const offered = !frame?.combat || !!run || !!practice?.demo || !!practice?.scene;
  // Where the realm is open, two stand side by side only in a scene and on a run, with no time to look for the other.
  const second = hero?.journey?.active ? actions[1] : undefined;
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
  const trying = choice?.trying;
  const rehearse = (...who: Calling[]) =>
    void game?.rehearse(...who).then(() => choose({ calling: choice?.calling, trying: who.length === 1 }));
  const stage = () => rehearse(...newcomer!.callings);
  hot.current = (k) => {
    if (!game || !frame || lost || blocked || status || stale) return;
    if (choice) {
      if (k === 'Escape' && trying) stage();
      if (k === 'mute') game.mute = !game.mute;
      return;
    }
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
    const taken = k === 'interact' ? actions[0] : k === 'second' ? second : undefined;
    if (k === 'interact' && !menu && offered && self?.hp && errand)
      return errand === 'map' ? panel('map') : send(errand);
    if (taken && !menu && offered && self?.hp) interact(taken[0]);
    if (k === 'map' || k === 'forge' || k === 'party') panel(k);
  };
  const trip = frame?.trip;
  const following = !!frame?.walking?.startsWith('ally:'),
    friend = following ? team?.members.find((m) => 'ally:' + m.id === frame!.walking) : undefined;
  const pinId = choice
    ? ''
    : trip
      ? trip.state === 'về bến'
        ? 'dock'
        : 'camp' + trip.camp
      : (!following && frame?.walking) || (manual ? goal : target);
  const dest = friend
    ? { x: friend.x, z: friend.z, label: friend.name }
    : frame && self
      ? direction(frame, pinId, self)
      : null;
  const atDestination = !!(self && dest && distance(self, dest) < 2);
  const reachedPin = !!(manual && !practice && frame && self && distance(self, marks(frame.area)[goal]) < 2);
  const campWait = pinId.startsWith('camp') ? frame?.campWait?.[Number(pinId.slice(4))] : 0;
  // Each side of the lake keeps its own pin, also through a reload and for this swordsman alone.
  const owner = choice ? undefined : link?.me;
  const pin = (id: string) => {
    if (!area) return;
    setPin({ area, id });
    carry(owner!, hero, { [area]: id }, send);
  };
  useEffect(() => {
    // Whoever played on another device comes back to what was chosen there.
    if (owner && hero && area && !stale && settle(owner, hero, send)) setPin({ area, id: pinOf(area, owner) });
  }, [owner, !!area, stale, hero?.journey?.active, hero?.journey?.road?.at]);
  useEffect(() => {
    if (!area || !owner) return;
    // Whoever has taken the boat has reached it.
    const left = area === 'shore' ? 'lake' : 'shore';
    if (pinOf(left, owner) === 'ferry') carry(owner, hero, { [left]: '' }, send);
    setPin({ area, id: pinOf(area, owner) });
    setPing(undefined);
  }, [area, owner]);
  useEffect(() => {
    if (reachedPin && !campWait) pin('');
  }, [reachedPin, campWait]);
  useEffect(() => {
    if (game && pinId && !stale) {
      game.goal = pinId;
      game.link.action('goal:' + pinId);
    }
  }, [game, pinId, area, stale]);
  useEffect(() => {
    // Others may have traded meanwhile. The books are read again without leaving their page.
    if (!stale && menu && hall) game?.link.action('hall:read');
  }, [stale]);
  useFocusWhen(!menu && !!fields, root);
  const v = voiceOf(hero),
    calling = self?.calling ?? 'sword';
  const [blow, cast] = BLOWS[calling];
  const volleyReady = (f: Frame) => Math.max(0, 1 - f.cast / ((f.duel ? 4 : moves[calling].rest) * HZ));
  const tip = frame && hero && actionTip(frame, equippedArt(hero)?.art);
  const martial = hero && profile(hero);
  const rank = hero ? level(hero.xp) : 1;
  const prev = thresholds[rank - 1],
    next = thresholds[rank];
  const xp = hero && next ? (hero.xp - prev) / (next - prev) : 1;
  const gate = frame?.area === 'shore' && self && distance(self, places.gate) < 25;
  const contributing = frame?.areaPreview && gate && frame.gate.phase === 'fight' && distance(self, places.gate) <= 22;
  const twins = frame?.areaPreview && run?.kind === 'palace' && run.step === 1;
  const foes = run ? actors.filter((a) => a.kind !== 'ronin' && (!twins || a.hp > 0)) : [];
  if (twins) foes.sort((a, b) => a.id.localeCompare(b.id));
  const guardian = duel
    ? actors.find((a) => duel.opponents.includes(a.id) && a.hp > 0)
    : run
      ? foes[0]
      : self && actors.find((a) => a.kind === 'warden' && distance(a, self) < 24);
  const warned =
    !stale &&
    !!hero?.journey?.active &&
    !!frame &&
    looming([guardian, ...foes, ...(gate ? actors.filter((a) => a.kind === 'gate') : [])], frame.tick);
  useLayoutEffect(() => notes.current!.hold(warned), [warned]);
  const strong = !!guardian || !!gate;
  const challenge = frame?.warden && 'count' in frame.warden ? frame.warden : undefined;
  const waiting =
    frame?.warden && 'wait' in frame.warden && (pinId === 'boss' || (self && distance(self, places.boss) < 12));
  const modal = (!!choice && !trying) || !!menu || !!frame?.dead || lost || !!blocked || !!status || stale;
  const ways = hero && frame && (
    <>
      <div className="world-row">
        {!practice && !run && !duel && enabled(hero, 'teaching') && (
          <Button onClick={() => openPage('teaching')}>
            {hero.journey?.school?.received && !hero.journey.school.received.accepted ? 'Có bài mới' : 'Truyền dạy'}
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
      </div>
      {hero.journey?.friends?.guild?.closing && <p>Bang của bạn đang chờ giải tán.</p>}
    </>
  );
  const track = (id: string) => {
    pin(id);
    panel('');
  };
  // Everything a page is drawn from. What is missing here still follows within a second.
  const seen = [
    ...[at?.id, hero, hall, team, ping, actors.length, forgeTab, goal, pinId],
    ...[status, lost, stale, sending, touch, game?.level],
    frame && glance(frame),
    nearby.join(),
  ];
  const pageOf = ({ page, tab }: Stop<Panel>) => {
    if (!fields || !hero || !frame || !self || !game) return null;
    if (page === 'near')
      return nearby.length ? (
        nearby.map(([id, name]) => (
          <Button key={id} onClick={() => interact(id)}>
            {v(name)}
          </Button>
        ))
      ) : (
        <p>Đã rời vị trí tương tác.</p>
      );
    if (page === 'forge') return <Forge {...fields} open={openPage} tab={forgeTab} setTab={setForgeTab} />;
    if (page === 'settings') return <WorldSettings preview={!!frame?.areaPreview} sound={game.level} set={(change) => game.set(change)} say={v} />;
    if (page === 'journal')
      return (
        <WorldJournal
          preview={frame.areaPreview}
          hero={hero}
          frame={frame}
          first={first.current}
          shortPlan={!!martial && heldLength(self.id) === '10'}
          paths={
            martial && (
              <div className="world-row">
                <Button onClick={() => openPage('plan')}>Việc kế</Button>
                <Button onClick={() => openPage('realm')}>Võ cảnh</Button>
                {enabled(hero, 'classes') && <Button onClick={() => openPage('calling')}>Lớp</Button>}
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
      );
    if (page === 'party')
      return (
        <>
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
              track={() => track('ferry')}
              send={(s) => send('team:' + s)}
              go={
                enabled(hero, 'routes')
                  ? (id) => {
                      panel('');
                      send('walk:ally:' + id);
                    }
                  : undefined
              }
            >
              {ways}
            </Party>
          )}
          {(duel || run) && ways}
        </>
      );
    if (page === 'map')
      return (
        <MapPanel
          open={openPage}
          {...fields}
          goal={pinId}
          actors={actors}
          team={team}
          ping={ping}
          pinned={!!manual}
          go={(id) => {
            track(id);
            send('walk:' + id);
          }}
          select={(id) => track(id === goal ? '' : id)}
        />
      );
    if (page === 'help')
      return (
        <>
          <p>Thế giới vẫn tiếp diễn khi mở trình đơn.</p>
          <div className="world-row">
            <Button onClick={() => panel('map')}>Bản đồ</Button>
            <Button onClick={() => panel('forge')}>{v('Kiếm phổ')}</Button>
            <Button onClick={() => panel('party')}>Đồng hành</Button>
            <Button onClick={() => panel('journal')}>Nhân vật</Button>
          </div>
          <div className="world-row">
            <Button onClick={() => openPage('settings')}>Cài đặt</Button>
            {!duel && !run && hero.journey?.active && hero.journey.friends && (
              <Button onClick={() => openPage('community', 'Riêng tư')}>Riêng tư</Button>
            )}
            <Button onClick={exit}>Về sân hồ</Button>
          </div>
          <ControlList touch={touch} controls={controlsIn(v)} />
          <h3 className="display">Chuyến đầu</h3>
          <p>
            Theo mũi tên đến bia đá phía tây bắc. Hạ 40 quái để chọn nhánh. Mỗi 5 quái cho ít nhất 1 tro. Tích 180{' '}
            {martial ? 'tu vi' : 'XP'} và 36 tro để nối chiêu tại lò rèn.
          </p>
          <p>
            {v('Chém khi vòng đỏ khép lại để đỡ đòn.')} Về bến hoặc tử trận làm tan hồn đang mang. Bạn vẫn giữ{' '}
            {martial ? 'tu vi' : 'XP'} và đồ đã cất.
          </p>
        </>
      );
    return <WorldAdventure {...fields} first={first.current} hall={hall} page={page} tab={tab} open={openPage} track={track} />;
  };
  const ready = !!fields;
  // Input must be active on the first visible HUD frame, including after a reconnect.
  useLayoutEffect(() => {
    if (game) game.menu = !ready || modal;
  }, [game, modal, ready]);
  return (
    <main lang="vi">
      <div className="stage world-stage" ref={host} />
      <div
        className="ui world"
        data-preview={frame?.areaPreview}
        data-large={frame?.areaPreview && large}
        data-touch={touch}
        data-pad={pad ?? undefined}
        data-warning={warning}
        data-boss={(strong && hero?.journey?.active) || undefined}
      >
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
          <Arriving progress={progress} />
        ) : choice && !trying ? (
          <Choosing
            newcomer={newcomer!}
            calling={choice.calling}
            touch={touch}
            pick={(calling) => choose({ calling })}
            rehearse={() => rehearse(choice.calling!)}
            enter={() => {
              live.current = undefined;
              choose(undefined);
              game.join();
            }}
          />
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
              <div className="hud__top" data-encounter={frame.areaPreview && !!(run || gate)}>
                {trying && (
                  <div className="hud__status">
                    <section className="wave">
                      <p className="wave__title display">Đánh thử</p>
                      <p className="wave__detail">
                        <span>{craftsmen[choice!.calling!].name} · Đỡ khi vòng đỏ khép lại</span>
                      </p>
                    </section>
                  </div>
                )}
                <div className="hud__status" hidden={trying}>
                  <section className="wave">
                    <p className="wave__title display">
                      {practice
                        ? v(practice.scene?.title ?? lessons[practice.step])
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
                    <ol className="wave__marks" aria-label={v(martial?.title ?? 'Cấp ' + rank)}>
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
                        <span>{practice.demo ? 'Thôi xem' : v('Trả kiếm')}</span>
                      </button>
                    ) : duel ? (
                      <button className="wave__detail world-track" onClick={() => openPage('versus')}>
                        <span>
                          {duel.count
                            ? (duel.rest ? 'Nghỉ · ' : 'Chuẩn bị · ') + duel.count
                            : Math.floor(duel.left / 60) + '′' + String(duel.left % 60).padStart(2, '0')}
                        </span>
                        <span>{duel.count && !duel.rest ? 'Hủy' : 'Rút'}</span>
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
                          onClick={() => (frame.walking || trip ? send('halt') : errand ? hot.current('interact') : panel('map'))}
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
                            ) : errand ? (
                              <>{errand === 'map' ? 'Xem đường' : 'Đi tới'} {!touch && <ActionHint action="formation" pad="east" />}</>
                            ) : atDestination ? (
                              'Đã đến'
                            ) : (
                              <>
                                <i style={{ transform: 'rotate(' + (-toward(self, dest) + Math.PI) + 'rad)' }}>
                                  <Mark of="up" />
                                </i>{' '}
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
                        aria-label={'Nhân vật · ' + hero.name + (martial ? ' · ' + v(martial.title) : '')}
                        onClick={() => panel('journal')}
                      >
                        {hero.name}
                      </button>
                      <span className="rank__meaning display-italic">{v(martial?.name ?? 'Cấp ' + rank)}</span>
                    </p>
                    <Meter
                      label={martial ? 'Tu vi' : 'Kinh nghiệm'}
                      className="meter--thin"
                      value={martial?.ratio ?? xp}
                      text={martial?.meter ?? xpText(hero.xp) + ' XP'}
                    />
                    <p className="rank__goal">
                      {practice?.demo || practice?.scene
                        ? practice.scene
                          ? v(practice.scene.hint)
                          : (practice.by ?? 'Thầy Giang') + ' đang diễn'
                        : practice
                          ? practice.response
                            ? practice.step === 1
                              ? v('Phóng kiếm ngay')
                              : v('Chém') + ' · ' + practice.progress + '/3'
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
                                    : contributing
                                      ? gateContribution(frame.gate)
                                      : (frame.petHint ?? v(task))}
                    </p>
                    <p className="rank__power">
                      {frame.blessing ? 'Phước · ' + frame.blessing + 's' : (
                        <>{xpText(hero.ash)} tro{'\u2003·\u2003'}{xpText(hero.seals)} ấn</>
                      )}
                    </p>
                  </section>
                </div>
                {!trying && guardian && (
                  <section className="boss">
                    {twins ? (
                      <div className="world-guardians">
                        {foes.map((foe) => (
                          <div key={foe.id}>
                            <GuardianHealth foe={foe} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <GuardianHealth
                        foe={guardian}
                        name={duel ? guardian.name : (run?.boss ?? 'Thạch Vệ')}
                        phase={challenge?.phase}
                      />
                    )}
                    <p className="boss__line">
                      {duel
                        ? duel.count
                          ? 'Bắt đầu sau ' + duel.count + ' giây'
                          : duel.war
                            ? 'Giữ đèn · ' + duel.score.join(' – ')
                            : v('Đỡ khi đường kiếm khép lại')
                        : run
                          ? v(run.hint)
                          : fieldHint(challenge)}
                    </p>
                  </section>
                )}
                {frame.areaPreview && frame.area === 'shore' && !guardian && !run && !duel && !practice && !trying && (
                  <WorldGate
                    gate={frame.gate}
                    self={self}
                    v={v}
                    unit={martial ? 'tu vi' : 'XP'}
                    breaker={current(hero).pair.includes('crush')}
                  />
                )}
                {gate && !frame.areaPreview && (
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
                      {frame.gate.phase === 'fight' && (
                        <>
                          {` · Ấn ${frame.gate.layer}/3 · `}
                          {frame.gate.open ? 'Mở' : 'Khóa ' + frame.gate.cracks + '/4'}
                          {' · '}
                          {frame.gate.creditLeft === 0
                            ? 'Hết hạn'
                            : frame.gate.recorded && <Mark of="done" says="Đã ghi" />}
                          {frame.gate.creditLeft === 0 ? ' ' : frame.gate.recorded ? ' Công ' : 'Công '}
                          {Math.min(3, frame.gate.credit)}/3
                        </>
                      )}
                    </p>
                  </section>
                )}
                <nav className="quick" aria-label="Điều khiển" data-crew={!!hasCrew}>
                  <div className="quick__row">
                    {!practice && (
                      <AutoSlashToggle vi={v('Tự chém')} on={frame.auto} onToggle={() => game.input.press('toggleAuto')} />
                    )}
                    <button
                      className="tool"
                      aria-label="Âm thanh"
                      title="Âm thanh (M)"
                      aria-pressed={!game.mute}
                      onClick={() => hot.current('mute')}
                    >
                      <Icon name={game.mute ? 'silence' : 'sound'} />
                    </button>
                    <button
                      className="tool"
                      aria-label="Trình đơn"
                      title="Trình đơn (Esc)"
                      hidden={trying}
                      onClick={() => panel('help')}
                    >
                      <Icon name="settings" />
                    </button>
                  </div>
                  <div className="quick__row" hidden={trying}>
                    <button className="tool" title={v('Kiếm phổ')} aria-label={v('Kiếm phổ')} onClick={() => panel('forge')}>
                      <Icon name={blow} />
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
                  <button className="world-count" hidden={trying} onClick={() => panel('party')}>
                    {hero.journey?.wallet?.deal ? 'Trao tay' : team?.invite ? 'Có lời mời' : frame.online + ' người'}
                    {team && team.members.length > 1 ? ' · Đội ' + team.members.length + '/4' : ''}
                  </button>
                  {hasCrew && <Crew members={team.members} self={self} frame={frame} />}
                </nav>
                {frame.areaPreview && touch && strong && <RotateTip vi hidden={modal} />}
                {notice && !modal && (
                  <div className="notes" key={notice.text} role={notice.refused ? 'alert' : 'status'}>
                    <div className="note" style={{ animationDuration: notice.refused ? '6s' : '3.5s' }}>
                      <span className={'note__sub' + (notice.refused ? ' world-alert' : '')}>{notice.text}</span>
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
                        label={v('Phi kiếm')}
                        className="meter--souls"
                        value={volleyReady(frame)}
                        text={v(familyName[duel.blade])}
                      />
                      <span>{v(familyName[duel.blade])}</span>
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
                          {frame.areaPreview
                            ? <>{frame.souls} hồn{frame.souls < 48 && <> <Mark of="next" says="tới" /> {nextSoul(frame.souls)}</>}</>
                            : <>{frame.souls} {frame.souls < 48 && '/ ' + (Math.floor(frame.souls / 12) + 1) * 12} hồn</>}
                        </span>
                        <span />
                        <span>
                          {tip || (frame.held
                            ? 'Luyện đỡ'
                            : frame.still
                              ? 'Tĩnh Thủy'
                              : frame.guard
                                ? 'Focus'
                                : (martial?.meter ?? xpText(hero.xp) + (next ? ' / ' + xpText(next) : '') + ' XP'))}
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
                    <ol aria-label={v('Phi kiếm')}>
                      {(duel ? [duel.blade] : practice ? (practice.scene?.pair ?? (['slash', 'crush'] as const)) : current(hero).pair).map(
                        (family, i) => (
                          <Slot
                            key={family}
                            index={i + 2}
                            answers={false}
                            blade={{
                              archetype: family,
                              tier: bladeTier(frame.souls, i),
                              id: i,
                              phase: frame.areaPreview && calling === 'sword' && !duel ? game.bladePhase(i) : 'orbit',
                            }}
                            mark={
                              calling === 'sword'
                                ? undefined
                                : { glyph: <SystemGlyph calling={calling} family={family} />, name: v(familyName[family]) }
                            }
                          />
                        ),
                      )}
                    </ol>
                    {!touch && (
                      <div className="formation">
                        <ActionHint action="slash" pad="west" />
                        {v('Chém')} / Đỡ
                      </div>
                    )}
                  </div>
                  {!touch && (
                    <Ability
                      label={v('Phi kiếm')}
                      action="volley"
                      pad="r1"
                      ready={volleyReady(frame)}
                      className="ability--volley"
                    />
                  )}
                </section>
              </div>
              {trying && (
                <div className="world-actions">
                  <button className="button display" onClick={stage}>
                    Thôi thử
                    {!touch && <KeyHint pad="start">Esc</KeyHint>}
                  </button>
                </div>
              )}
              {!trying && !!actions.length && offered && self.hp > 0 && (
                <div className="world-actions">
                  {actions.map(([id, name], i) => (
                    <button className="button display" key={id} onClick={() => interact(id)}>
                      {id === 'travel' && gathering ? 'Tập hợp nhóm' : v(name)}
                      {i === 0 && !touch && !errand && <ActionHint action="formation" pad="east" />}
                      {i === 1 && second && !touch && <KeyHint pad="select">{nameOfKey('KeyV')}</KeyHint>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {touch && <RotateTip vi hidden={modal || strong} />}
            {!modal && touch && (
              <div className="touch" key={String(portrait)}>
                <Stick input={game.input} />
                <div className="touch__buttons" role="group" aria-label="Tác chiến">
                  {!trying && (
                    <TouchButton icon="map" className="thumb--formation" onPress={() => panel('map')}>
                      Bản đồ
                    </TouchButton>
                  )}
                  <TouchButton icon={blow} className="thumb--slash" onPress={() => game.input.press('slash')}>
                    {v('Chém')}
                  </TouchButton>
                  <TouchButton
                    icon={cast}
                    className="thumb--volley"
                    ready={volleyReady(frame)}
                    onPress={() => game.input.press('volley')}
                  >
                    {v('Phi kiếm')}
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
            {pages ? (
              <div className="fading" data-leaving={leaving}>
                <Sheet
                  touch={touch}
                  open={!leaving}
                  watch={frame.areaPreview && !status && !stale && !frame.dead && (
                    <Watch self={self} threat={game.incoming(self)} combat={frame.combat} />
                  )}
                  waiting={!!status || stale}
                  busy={busy}
                  notice={
                    frame.dead
                      ? { text: frame.fallen ?? 'Đã gục · Đóng để hồi sinh' }
                      : menu === 'map' && notice?.text === ping?.text
                        ? undefined
                        : notice
                  }
                  title={v({ ...titles, map: frame.area === 'shore' ? 'Bến Đèn' : 'Băng Hồ' }[pages.at(-1)!.page])}
                  at={pages.at(-1)}
                  close={back}
                >
                  {/* The open page comes first, so whoever looks for the first of something finds it there. */}
                  {pages
                    .slice(-KEPT)
                    .reverse()
                    .map((step, i) => (
                      <Activity key={step.id} mode={i ? 'hidden' : 'visible'}>
                        <Still draw={() => pageOf(step)} on={i || leaving ? undefined : seen} />
                      </Activity>
                    ))}
                </Sheet>
              </div>
            ) : (
              frame.dead > 0 && (
                <Sheet title="Hồn về bến" touch={touch} notice={notice} waiting={!!status || stale}>
                  {frame.fallen && <p className="world-alert" role="status">{frame.fallen}</p>}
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
