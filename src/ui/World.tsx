import { Activity, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { present, within, nextAtDock } from '../world/hub';
import { nameOfKey } from '../engine/keys';
import { WorldApp } from '../engine/WorldApp';
import { flags } from '../flags';
import { useT } from '../i18n/useT';
import type { LoadedAssets } from '../render/assets';
import { serverNow } from '../net/world';
import { crowded, huntPrompt } from '../world/hunts';
import { expeditions, readyPrompt } from '../world/runs';
import { current, presetCount, type Area, type Hero } from '../world/build';
import { apart as gapOf } from '../world/versus';
import { HZ, type Frame, type Pose, type Signal } from '../world/protocol';
import { Tally } from '../world/tally';
import { distance, marks, places, toward } from '../world/shore';
import { useFocusWhen, useKeyboardInset, useLinger, useMediaQuery } from './hooks';
import { Dial } from './parts/Dial';
import { Icon } from './parts/icons';
import { LordBar } from './parts/LordBar';
import { BLOWS, Commands, Companions, Compass, Countdown, face, Readout, Refusal, Watch } from './WorldHub';
import { looks } from './crafts';
import { craftOf, injury, incoming, skillsShown, targets, type Injury } from './worldHud';
import { Training, type Study } from './WorldTraining';
import { LOW_HEALTH } from './hud/Vitals';
import { ActionHint, Button, KeyHint } from './parts/Button';
import { ControlList } from './parts/ControlList';
import { Mark } from './parts/Mark';
import { Meter } from './parts/Meter';
import { Notice } from './parts/Notice';
import { glance, Still } from './parts/Still';
import { tidings } from './habits';
import { looming, LOOT, Notes, PARTY, REFUSED, SAVED } from './notes';
import { isSaved, Pending } from './pending';
import { remember } from './remember';
import { carry, heldLength, pinOf, settle } from './road';
import { begin, watchVisit, type Visit } from './visit';
import { LoadingBar } from './screens/Loading';
import { useHud } from './store';
import { RotateTip } from './touch/RotateTip';
import { SkillButton, Stick, TouchButton } from './touch/TouchControls';
import { comeByGate } from './towerGate';
import { controlsIn, exit, type Call, type Newcomer } from './WorldEntry';
import { Choosing } from './WorldCalling';
import { terms } from '../world/bouts';
import { craftsmen, type Calling } from '../world/callings';
import { dashIn, frameData } from '../world/moves';
import { direction, quest, wardenStatus } from '../world/route';
import { attacks } from '../world/warden';
import { gateContribution } from '../world/gate';
import { Found, Pause } from './arena/Pause';
import { Plate } from './arena/Plate';
import { useRead } from './arena/read';
import { Result } from './arena/Result';
import { WorldArena } from './WorldArena';
import { clock, nameIn, whole } from './WorldBout';
import { remaining, useArms } from './WorldRivals';
import { WorldGate } from './WorldGate';
import { inRift, RiftStrip } from './WorldRift';
import { forPin, Forge, gateText, localActions, MapPanel, Party, type Team } from './WorldPanels';
import { forms as lessons } from '../world/teaching';
import { callingOf } from '../world/callings';
import { enabled } from '../world/journey';
import { hasStature, profile, reached } from '../world/progression';
import { waitingSouls } from '../world/relics';
import { joined, listed, readSaid, say, textOf, type Word } from '../world/say';
import { kept, useWords, wordFrame, wordsNow } from './words';
import { Boards, chapters, WorldAdventure, type Page } from './WorldAdventure';
import { WorldJournal } from './WorldJournal';
import { HuntMap, huntOf, huntProgress, huntTask, lordTip, outingPage } from './WorldHunts';
import { SoulScene, takenBetween, wonBetween, type Taken } from './WorldRelics';
import type { Notice as Said } from './hub/Frame';
import { SettingsPage } from './hub/SettingsPage';
import { groupAt, groupsIn, Way, type Book, type Stop } from './hub/way';
import { Sheet } from './WorldSheet';
import '../styles/world.css';
import '../styles/worldHub.css';
import '../styles/arena.css';

type Panel = Page | Study | 'near' | 'map' | 'party' | 'forge' | 'help' | 'journal' | 'settings' | 'arena';
const titles = {
  ...chapters,
  skills: 'Võ kỹ',
  traits: 'Mạch tu luyện',
  stats: 'Chỉ số nhân vật',
  near: 'Tương tác',
  forge: 'Kiếm phổ',
  party: 'Đồng hành',
  journal: 'Nhân vật',
};
/** Where each page stands. What is offered at a place (`near`) belongs to that place and to no group. */
const book: Book<Panel> = {
  character: ['journal', 'profile', 'stats', 'traits', 'plan', 'realm', 'calling'],
  arts: ['forge', 'skills', 'arts', 'workshop', 'relics', 'professions'],
  map: ['map', 'story', 'hunt', 'stable'],
  company: ['party', 'community', 'market', 'runs', 'hunts', 'versus'],
  records: ['merits', 'memories', 'teaching', 'boards', 'tasks'],
  menu: ['help', 'settings'],
};
/** What is left of it in the arena. A page that is about the region, or orders something there, stays outside. */
const inside: Book<Panel> = {
  character: ['journal', 'profile', 'stats', 'traits'],
  arts: ['skills'],
  company: ['arena'],
  records: ['boards', 'tasks'],
  menu: ['help', 'settings'],
};
/** So many pages stay mounted on the way back, with their tabs and what was typed in them. */
const KEPT = 6;
/** As long as the sheet fades out. */
const LEAVING = 160;

/** On a gamepad the second of two offers is the button of the first, held. */
function SecondHint() {
  const t = useT('world');
  const pad = useHud((s) => s.pad);
  return (
    <>
      {flags.keys && pad ? t('controls.hold') + ' ' : ''}
      <KeyHint pad={flags.keys ? 'east' : 'select'}>{nameOfKey('KeyV')}</KeyHint>
    </>
  );
}

/** Loading may never come to an end, so there is a way back after a while. */
function Arriving({ progress }: { progress: number }) {
  const t = useT('world');
  const [late, wait] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => wait(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <LoadingBar progress={progress} mode="world" />
      {late && (
        <div className="world-retreat">
          <Button onClick={exit}>{t('world.leave')}</Button>
        </div>
      )}
    </>
  );
}

const dashReady = (f: Frame, self: Pose) =>
  Math.max(0, 1 - dashIn(f, self) / (f.duel ? terms : frameData[self.calling ?? 'sword']).dash.cooldown);
function fieldHint(state?: Extract<Frame['warden'], { count: number }>) {
  if (state && !state.joined) return wardenStatus(state);
  if (state?.move) return state.move === 'fan' ? 'Quét rộng · Lướt ra sau' : textOf(say(attacks.ring.tip));
  if (state?.opening) return 'Sơ hở · Đánh trả';
  if (state?.phase) return state.untouched ? 'Chưa trúng · Đỡ hoặc lướt' : 'Đỡ hoặc lướt ra sau';
  return state?.untouched ? 'Chưa trúng đòn · Đỡ hoặc lướt' : 'Đỡ nhát quét hoặc lướt ra sau lưng';
}


export default function World({ assets, newcomer, arena = false, call }: { assets: LoadedAssets; newcomer?: Newcomer; arena?: boolean; call?: Call }) {
  const t = useT('world');
  /** Before there is a fighter: the cards, or one calling tried at a dummy. */
  const [choice, choose] = useState<{ calling?: Calling; trying?: boolean } | undefined>(newcomer && {});
  const forgeTab = useRef('');
  const portrait = useMediaQuery('(orientation: portrait)');
  const touchDevice = useMediaQuery('(pointer: coarse)');
  const pad = useHud((s) => s.pad);
  const touch = touchDevice && !pad;
  const large = useHud((s) => s.settings.largeText);
  const warning = useHud((s) => s.settings.warning);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    app = useRef<WorldApp | null>(null);
  const [folded, fold] = useState(false);
  const injuryRef = useRef<Injury>(undefined);
  const focusId = useRef<string>(undefined);
  const [progress, load] = useState(0);
  const [lost, graphics] = useState(false);
  const [status, setStatus] = useState(''),
    [notice, tell] = useState<Said>(),
    [blocked, block] = useState<Word>('');
  const [pinned, setPin] = useState<{ area: Area; id: string }>(),
    [team, setTeam] = useState<Team>();
  const tabOf = useRef<(page: Panel) => string | undefined>(() => undefined);
  // The arena has a way of its own, so whoever leaves it finds the pages of the world as they were.
  const [trails] = useState(() => {
    const tab = (page: Panel) => tabOf.current(page);
    return { world: new Way(book, tab), arena: new Way(inside, tab) };
  });
  const [trail, turn] = useState(trails.world.trail);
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
  const [fights, setFights] = useState<import('../world/versus').ArenaView>(),
    [friends, setFriends] = useState<import('../world/versus').FriendsView>(),
    [ended, setEnded] = useState<import('../world/versus').Outcome>();
  /** With what he goes into the next match, and the blows of the last one. */
  const [arms, bring] = useArms(),
    [read, finish] = useRead();
  const blows = useRef<Tally>(undefined);
  blows.current ??= new Tally();
  /** The arena looked for an opponent when it was heard of last, and what it had found. `cut`: the connection was lost since. */
  const seeking = useRef({ on: false, cut: false, wide: false, shade: false });
  const [ping, setPing] = useState<Signal>();
  const signalTimer = useRef(0);
  const first = useRef<Visit | null>(null);
  const known = useRef<Hero>(undefined);
  /** The lord whose treasure has not been shown yet, and the soul that is being taken in. */
  const [left, receive] = useState<number>(),
    [soul, absorb] = useState<Taken>();
  useEffect(watchVisit, []);
  useKeyboardInset();
  useEffect(() => {
    let disposed = false;
    const read = (said: Word) => wordsNow(app.current?.link.hero)(said);
    const toast = (said: Word, weight: number) => {
      const text = read(said);
      notes.current!.add(text, weight);
      return text;
    };
    const engine = new WorldApp(
      host.current!,
      (m) => {
        // What was asked for is worth more than what a fight brings in by itself.
        const asked = pending.current.busy(performance.now());
        if (['hall', 'hero', 'notice', 'welcome', 'blocked'].includes(m.op)) pending.current.settle();
        if (m.op === 'hall') setHall(m.view);
        if (m.op === 'arena') {
          const { on, cut, wide, shade } = seeking.current,
            { search, last } = m.view;
          // The arena itself was started again, and with it went every search.
          if (on && cut && !search && !m.view.match) toast(t('arena.stopped'), REFUSED);
          // Whatever the search brings is said once, for whoever has no page open.
          if (search?.wide && !wide) toast(t('arena.apart', { n: gapOf(search.might, search.wide.might) }) + ' · ' + t('arena.bothAgree'), PARTY);
          else if (search?.shade && !shade) toast(t('arena.meanwhile'), PARTY);
          seeking.current = { on: !!search, cut: false, wide: !!search?.wide, shade: !!search?.shade };
          setEnded(last?.home ? last : undefined);
          setFights(m.view);
        }
        if (m.op === 'friends') setFriends(m.view);
        if (m.op === 'blocked') block(kept(m.message, m.said));
        if (m.op === 'tower') {
          comeByGate(true);
          remember('mode', 'tower');
          exit();
        }
        if (m.op === 'welcome') {
          injuryRef.current = undefined;
          focusId.current = undefined;
          setTeam(undefined);
          setPing(undefined);
          blows.current!.miss();
          setFights(undefined);
          setFriends(undefined);
          seeking.current.cut = true;
          block('');
          // Whoever still chooses a calling plays without a server, and with somebody who is not kept.
          if (m.epoch) first.current ??= begin(m.me, m.hero, Date.now());
          const said = readSaid(m.said);
          if (m.receipt) toast(said ? joined(say('tidings.lastKept'), said) : 'Lần lưu gần nhất · ' + m.receipt, LOOT);
        }
        if (m.op === 'hero') toast(kept(m.message, m.said), asked ? SAVED : LOOT);
        if (m.op === 'hero' || (m.op === 'welcome' && m.epoch)) {
          const mark = reached(known.current, m.hero),
            lord = wonBetween(known.current, m.hero),
            taken = takenBetween(known.current, m.hero);
          if (lord !== undefined) receive(lord);
          if (taken) absorb(taken);
          known.current = m.hero;
          if (mark) toast(mark, SAVED);
        }
        if (m.op === 'notice') toast(kept(m.message, m.said), m.refused ? REFUSED : SAVED);
        if (m.op === 'team') {
          setTeam(m);
          if (m.ping) {
            const { text, said } = m.ping;
            setPing({ ...m.ping, text: toast(kept(text, said && [said]), PARTY) });
            clearTimeout(signalTimer.current);
            signalTimer.current = window.setTimeout(() => setPing(undefined), 12000);
          } else
            setPing((last) =>
              (last?.from && !m.members.some((a) => a.id === last.from)) || m.members.length <= 1 ? undefined : last,
            );
        }
        if (m.op === 'frame') {
          wordFrame(m, read);
          // Whoever leaves the arena has ended the search himself.
          if (!m.arena) seeking.current.on = false;
          const { actors, me } = engine.link;
          blows.current!.take(m, actors.get(me), actors.get(m.duel?.opponents[0] ?? ''));
          injuryRef.current = injury(m, injuryRef.current);
          refresh((t) => t + 1);
        }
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
          return newcomer ? engine.rehearse(...newcomer.callings) : engine.join(false, arena);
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
  /** In the arena there is no way to go, nobody to talk to and nothing to pick up. */
  const apart = !!frame?.arena,
    search = fights?.search;
  const way = apart ? trails.arena : trails.world,
    chapter = apart ? inside : book;
  /** Whatever asks for a page of the region in there gets the one of the arena. */
  const reach = (page: Panel): Panel => (apart && !Object.values(inside).flat().includes(page) ? 'arena' : page);
  /** Nor does a hunt follow a pin. Where it goes next stands in its frame. */
  const hunt = huntOf(frame);
  const area = apart || hunt ? undefined : frame?.area;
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
  tabOf.current = (page) =>
    page === 'forge' ? forgeTab.current || (hero?.journey?.active && !atStone ? 'Trang bị' : 'Kiếm kỹ') : undefined;
  function go(step: () => void) {
    step();
    if (way.trail.length) notes.current!.clear();
    if (game) game.menu = !!way.trail.length || !!result || !!frame?.dead;
    turn(way.trail);
  }
  const leave = () => go(() => way.leave()),
    back = () => go(() => way.back());
  /** The same page a second time closes it. */
  const panel = (page: Panel) => (reach(page) === way.trail.at(-1)?.page ? leave() : go(() => way.show(reach(page))));
  const openPage = (page: Panel, tab?: string) => go(() => way.open(reach(page), tab));
  const fields = hero && frame && self ? { hero, frame, self, send, busy, sending } : null;
  const run = frame?.run,
    duel = frame?.duel,
    practice = frame?.practice;
  /** How the last match went, until he has read it. Whoever came for this one only reads it back where they were. */
  const last = apart ? (fights?.last?.home ? undefined : fights?.last) : ended,
    result = duel || last?.id === read ? undefined : last;
  useLayoutEffect(() => {
    if (hunt) for (const said of [huntPrompt(hunt.grade), crowded]) notes.current!.dismiss(v(said));
    else if (frame?.areaPreview && run && run.kind !== 'hunt') notes.current!.dismiss(v(readyPrompt(run.kind)));
    if (run || duel || practice) leave();
    // Who has asked whom is settled.
    if (apart && duel) notes.current!.clear();
  }, [run?.kind === 'hunt' ? run.number : run?.boss, duel?.id, practice?.id]);
  useLayoutEffect(() => {
    // Whoever comes from the ring is in the middle of a match and goes back by themselves.
    if (apart && !duel && !result) go(() => way.show('arena'));
    else leave();
  }, [apart]);
  /** Whom to ask as soon as there is a way to. Somebody who did not get in right away has long done something else. */
  const wanted = useRef(call && { ...call, until: performance.now() + 30000 });
  useEffect(() => {
    const { id, even, until } = wanted.current ?? {};
    if (!id || !apart || !hero || status || stale) return;
    wanted.current = undefined;
    if (until! > performance.now())
      send('arena:ask:' + current(hero).pair[0] + ':' + id + (even ? ':even' : '') + (touchDevice ? ':touch' : ':desk'));
  }, [apart, !!hero, status, stale]);
  useEffect(() => {
    // The page he may have open is about the match that is over now.
    if (result) leave();
  }, [result?.id]);
  /** Read once, it is not brought up again. In the arena its page is what comes next. */
  const closeResult = () => {
    finish(result!.id);
    setEnded(undefined);
    if (apart) go(() => way.show('arena'));
  };
  const free = !apart && !run && !duel && !practice && !!frame && !frame.combat && !frame.dead && !frame.lobby;
  // What a lord left is shown once the fight is over and nothing else is being read.
  useEffect(() => {
    if (left === undefined || !free || menu || soul || !hero || !enabled(hero, 'relics')) return;
    receive(undefined);
    openPage('relics', 'lord:' + left);
  }, [left, free, menu, soul]);
  useEffect(() => {
    if (soul) leave();
  }, [soul]);
  const endScene = () => {
    absorb(undefined);
    if (free && hero && waitingSouls(hero).length) openPage('relics');
  };
  useEffect(() => {
    if (soul && !free) absorb(undefined);
  }, [soul, free]);
  const [target, task] = fields && !apart ? quest(fields.hero, fields.frame, fields.self, serverNow()) : ['', ''];
  const manual = frame && Object.hasOwn(marks(frame.area), goal);
  const errand = !choice && !apart && hero && frame && self && nextAtDock(hero, frame, self, target, !!manual);
  const nearby =
    practice || duel || run || frame?.lobby || apart
      ? []
      : fields
        ? forPin(localActions(fields), manual ? goal : target, fields)
        : [];
  /** Somebody waits for an answer in the arena: whoever has asked by name, or whom the search has found further away. */
  const asked = fights?.from || friends?.from || (search?.wide && !search.wide.yes);
  const actions: [string, string][] = run?.choice
    ? [
        ['run:boat', 'Giữ thuyền'],
        ['run:bell', 'Phá chuông'],
      ]
    : practice
      ? (practice.scene?.acts ?? (practice.demo ? [['study:try', 'Tự thử']] : []))
      : apart && !duel
        ? [['arena', t(asked ? 'arena.answer' : search?.shade ? 'arena.shade' : search ? 'arena.searching' : 'arena.find')]]
      : frame?.lobby
        ? [[outingPage(frame), frame.lobby.search ? 'Đang tìm nhóm' : 'Xác nhận nhóm']]
      : friends?.from && !duel && !frame?.combat
        ? [['arena', t('arena.answer')]]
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
      team.members.some((m) => !within(m, area) || m.online === false || (m.boat && m.boat !== 'ready')));
  function interact(arg: string) {
    if (arg === 'near' || arg === 'arena') return panel(arg);
    if (menu === 'near' && !Object.hasOwn(chapters, arg)) leave();
    if (Object.hasOwn(chapters, arg)) openPage(arg as Page);
    else if (arg === 'open') {
      if (atStone && !hero?.rootKnown) openPage('forge', 'Kiếm kỹ');
      else panel('forge');
    } else if (arg === 'travel' && gathering) panel('party');
    else send(arg);
  }
  const trying = choice?.trying;
  const rehearse = (...who: Calling[]) =>
    void game?.rehearse(...who).then(() => choose({ calling: choice?.calling, trying: who.length === 1 }));
  const stage = () => rehearse(...newcomer!.callings);
  hot.current = (k) => {
    if (!game || !frame || lost || blocked || status || stale) return;
    if (k.startsWith('set:')) {
      const set = Number(k.slice(4));
      if (pausing && !menu && set < presetCount(hero!)) send('vs:set:' + set);
      return;
    }
    if (choice) {
      if (k === 'Escape' && trying) stage();
      if (k === 'mute') game.mute = !game.mute;
      return;
    }
    if (frame.dead) {
      if (menu && k === 'Escape') leave();
      return;
    }
    if (k === 'mute') {
      game.mute = !game.mute;
      refresh((t) => t + 1);
      return;
    }
    if (k === 'Escape' && soul) return endScene();
    if (k === 'Escape' && result && !menu) return closeResult();
    if (pausing && !menu && (k === 'next' || k === 'previous')) {
      const own = fights?.match?.set ?? 0,
        all = presetCount(hero!);
      if (all > 1) send('vs:set:' + ((own + (k === 'next' ? 1 : all - 1)) % all));
      return;
    }
    if (k === 'Escape') return menu ? back() : panel('help');
    if (menu && flags.hub && (k === 'next' || k === 'previous')) return go(() => way.turn(k === 'next' ? 1 : -1));
    // On a gamepad the second one is taken by holding the first, so its button is free for the pages.
    const taken = k === 'interact' ? actions[0] : k === 'second' || (k === 'select' && !flags.keys) ? second : undefined;
    if (k === 'interact' && !menu && offered && self?.hp && errand)
      return errand === 'map' ? panel('map') : send(errand);
    if (taken && !menu && offered && self?.hp) interact(taken[0]);
    else if (k === 'select' && !menu && (flags.hub || flags.keys)) go(() => way.again(apart ? 'arena' : 'journal'));
    if (k === 'map' || k === 'forge' || k === 'party') panel(k);
  };
  /** A shadow is named on this page, in its language. */
  const called = (a: Pose) => {
    const match = apart && duel ? fights?.match : undefined;
    if (match?.shade && a.id !== self?.id) return nameIn(t, match, match.sides[1]);
    const guards = run?.kind !== 'hunt' && run?.said?.foes[a.id];
    return guards ? v(kept(a.name, [guards])) : a.name;
  };
  /** Between two rounds in the arena, when another set can be chosen. */
  const pausing = apart && !!duel?.count && (duel.round ?? 1) > 1;
  const trip = frame?.trip;
  const following = !!frame?.walking?.startsWith('ally:'),
    friend = following ? team?.members.find((m) => 'ally:' + m.id === frame!.walking) : undefined;
  const pinId = choice || hunt
    ? ''
    : trip
      ? trip.state === 'về bến'
        ? 'dock'
        : 'camp' + trip.camp
      : (!following && frame?.walking) || (manual ? goal : target);
  const dest = hunt
    ? { ...hunt.goal, label: huntProgress(t, hunt) }
    : friend && within(friend, area) && friend.online !== false
      ? { x: friend.x, z: friend.z, label: friend.name }
      : frame && self
        ? direction(frame, pinId, self)
        : null;
  const placeName = frame && self && Object.values(marks(frame.area)).find((place) => distance(self, place) < 6)?.label;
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
  useFocusWhen(!menu && !result && !!fields, root);
  /** The same fighter plays in another tab, and this one can take over. */
  const elsewhere = typeof blocked === 'string' ? blocked.includes('tab') : listed(blocked)[0].code === 'gate.otherTab';
  const v = useWords(hero),
    calling = self?.calling ?? 'sword';
  const [blow] = BLOWS[calling];
  const craft = frame && craftOf(frame);
  const martial = hero && profile(hero);
  const atStone = frame?.area === 'shore' && self && distance(self, places.shrine) < 8;
  const gate = !hunt && frame?.area === 'shore' && self && distance(self, places.gate) < 25;
  const contributing = frame?.areaPreview && gate && frame.gate.phase === 'fight' && distance(self, places.gate) <= 22;
  const foes = frame && self ? targets(actors, frame, self, focusId.current) : [];
  const guardian = foes[0];
  /** The bar of a rift, unless something greater stands there. */
  const rift = !run && !duel && !trying && !frame?.practice && guardian?.kind !== 'warden' && inRift(frame?.rift) && !(gate && ['calling', 'fight'].includes(frame.gate.phase)) ? frame.rift : undefined;
  useLayoutEffect(() => {
    focusId.current = guardian?.id;
  }, [guardian?.id]);
  const offline = !!status || stale;
  const refused = offline ? undefined : game?.refusal();
  const threat = !offline && !!self && !!frame && incoming(actors, frame, self);
  const loss = !offline ? injuryRef.current?.amount : undefined;
  const low = !!self && self.hp < self.max * LOW_HEALTH;
  const alert = offline
    ? ''
    : self && self.hp <= 0
      ? run
        ? 'Đã gục · Chờ đồng đội'
        : 'Đã gục'
      : threat
        ? 'Đòn sắp tới'
        : low
          ? 'Nguy cấp'
          : loss
            ? 'Trúng đòn'
            : '';
  const alarm = alert && (
    <div className="hub-alert" role="status">
      <Mark of="full" />
      {alert}
    </div>
  );
  /** Health and where the danger is, for whoever reads something while the fight goes on. */
  const watching = () =>
    !!game && !!self && !!frame && !status && !stale && !frame.dead && (
      <Watch self={self} threat={game.incoming(self)} combat={frame.combat} />
    );
  const warned =
    !stale &&
    !!hero?.journey?.active &&
    !!frame &&
    looming([...foes, ...(gate ? actors.filter((a) => a.kind === 'gate') : [])], frame.tick);
  useLayoutEffect(() => notes.current!.hold(warned || threat || low), [warned, threat, low]);
  const strong = !!guardian || !!gate;
  const challenge = frame?.warden && 'count' in frame.warden ? frame.warden : undefined;
  const waiting =
    frame?.warden && 'wait' in frame.warden && (pinId === 'boss' || (self && distance(self, places.boss) < 12));
  const modal = (!!choice && !trying) || !!menu || !!result || !!frame?.dead || lost || !!blocked || !!status || stale;
  const ways = hero && frame && (
    <>
      <div className="world-row">
        {!practice && !run && !duel && enabled(hero, 'teaching') && (
          <Button onClick={() => openPage('teaching')}>
            {hero.journey?.school?.received && !hero.journey.school.received.accepted ? 'Có bài mới' : 'Truyền dạy'}
          </Button>
        )}
        {!run && enabled(hero, 'pvp') && <Button onClick={() => openPage('versus')}>Tranh đèn</Button>}
        {!duel && !run && !apart && enabled(hero, 'arena') && (
          <>
            <Button onClick={() => send('arena:enter')}>{t('arena.enter')}</Button>
            <Button onClick={() => openPage('arena')}>{t(friends?.from ? 'arena.answer' : 'arena.asking')}</Button>
          </>
        )}
        {!duel && !run && enabled(hero, 'market') && <Button onClick={() => openPage('market')}>Chợ bến</Button>}
        {!duel && !run && hero.journey?.active && hero.journey.friends && (
          <Button onClick={() => openPage('community')}>Nhà đèn</Button>
        )}
        {!duel && !hunt && enabled(hero, 'runs') && (
          <Button onClick={() => openPage('runs')}>
            {run ? 'Phụ bản' : frame.lobby ? 'Xác nhận nhóm' : 'Tìm nhóm'}
          </Button>
        )}
        {!duel && (hunt || !run) && enabled(hero, 'hunts') && (
          <Button onClick={() => openPage('hunts')}>{t('hunts.title')}</Button>
        )}
      </div>
      {hero.journey?.friends?.guild?.closing && <p>Bang của bạn đang chờ giải tán.</p>}
    </>
  );
  const track = (id: string) => {
    pin(id);
    leave();
  };
  // Everything a page is drawn from. What is missing here still follows within a second.
  const seen = [
    ...[at?.id, hero, hall, team, ping, fights, friends, arms, actors.length, at?.tab, game?.mute, goal, pinId],
    ...[status, lost, stale, sending, touch, game?.level, folded],
    frame && glance(frame),
    nearby.join(),
  ];
  const pageOf = ({ page, tab }: Stop<Panel>) => {
    if (!fields || !hero || !frame || !self || !game) return null;
    if (page === 'skills' || page === 'traits' || page === 'stats')
      return <Training {...fields} page={page} tab={tab} open={openPage} track={track} plain={!!duel && (!apart || !!fights?.match?.even)} />;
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
    if (page === 'forge')
      return (
        <Forge
          {...fields}
          open={openPage}
          tab={tab ?? 'Kiếm kỹ'}
          setTab={(value) => {
            if (!at || at.page !== 'forge') return;
            forgeTab.current = at.tab = value;
            refresh((t) => t + 1);
          }}
        />
      );
    if (page === 'settings')
      return (
        <>
          <p>{t('worldSettings.shared')}</p>
          <SettingsPage mode="world" game={game} touch={touch} preview={!!frame.areaPreview} sound={game.level} reset={() => game.resetSettings()} calling={enabled(hero, 'classes') ? callingOf(hero) : undefined} />
        </>
      );
    if (page === 'arena') return <WorldArena {...fields} view={fights} friends={friends} arms={arms} bring={bring} />;
    if (page === 'journal')
      return (
        <WorldJournal
          preview={frame.areaPreview}
          hero={hero}
          frame={frame}
          first={first.current}
          shortPlan={!!martial && heldLength(self.id) === '10'}
          paths={
            <>
              <div className="world-row">
                <Button onClick={() => openPage('stats')}>Chỉ số</Button>
                <Button onClick={() => openPage('skills')}>Võ kỹ</Button>
                <Button onClick={() => openPage('traits')}>Mạch tu luyện</Button>
                {!apart && <Button onClick={() => openPage('forge')}>{v('Kiếm phổ')}</Button>}
              </div>
              {dest && !run && !duel && !practice && !apart && (
                <div className="world-row">
                  <span>
                    {manual ? 'Đã ghim' : v(task)} · {dest.label}
                  </span>
                  <Button onClick={() => openPage('map')}>Xem bản đồ</Button>
                  {!manual && Object.hasOwn(marks(frame.area), pinId) && (
                    <Button onClick={() => track(pinId)}>Ghim {dest.label}</Button>
                  )}
                </div>
              )}
              {martial && !apart && (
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
              )}
              {(flags.hub || (martial && !apart)) && (
                <div className="world-row">
                  <Boards hero={hero} open={openPage} />
                </div>
              )}
            </>
          }
        />
      );
    if (page === 'party') {
      const member = team?.members.find((m) => m.id === tab);
      const seen = actors.find((a) => a.id === tab);
      const near = member && member.online !== false && present(member, frame, seen).here && seen;
      return (
        <>
          {!duel && !run && (
            <Party
              selected={tab}
              team={team}
              hero={hero}
              self={self}
              actors={actors}
              area={frame.area}
              salute={
                frame.combat
                  ? undefined
                  : () => {
                      leave();
                      send('salute');
                    }
              }
              track={() => track('ferry')}
              send={(s) => send('team:' + s)}
              go={
                enabled(hero, 'routes')
                  ? (id) => {
                      leave();
                      send('walk:ally:' + id);
                    }
                  : undefined
              }
            >
              {ways}
            </Party>
          )}
          {(duel || run) && (
            <>
              {tab && (
                <p>
                  {member
                    ? member.name + ' · ' + (near ? near.hp + ' / ' + near.max + ' HP' : 'Chưa cập nhật')
                    : 'Người này đã rời nhóm.'}
                </p>
              )}
              {ways}
            </>
          )}
        </>
      );
    }
    if (page === 'map' && hunt) return <HuntMap {...fields} t={t} run={hunt} actors={actors} team={team} />;
    if (page === 'map')
      return (
        <MapPanel
          folded={folded}
          fold={() => fold(!folded)}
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
          <p>Thế giới vẫn tiếp diễn khi mở trình đơn. {frame.online} người đang chơi.</p>
          <div className="world-row">
            <Button aria-pressed={!game.mute} onClick={() => hot.current('mute')}>
              {t('common.sound')} · {t(game.mute ? 'choices.false' : 'choices.true')}
            </Button>
            <Button onClick={() => openPage('skills')}>Võ kỹ</Button>
            <Button onClick={() => openPage('stats')}>Chỉ số</Button>
          </div>
          {/* With the switch they stand in the row of groups. */}
          {apart ? (
            <div className="world-row">
              <Button onClick={() => panel('arena')}>{t(duel ? 'arena.match' : 'glossary.arena')}</Button>
              {!duel && <Button onClick={() => send('arena:leave')}>{t('arena.leave')}</Button>}
            </div>
          ) : !flags.hub && (
            <div className="world-row">
              <Button onClick={() => panel('map')}>Bản đồ</Button>
              <Button onClick={() => panel('forge')}>{v('Kiếm phổ')}</Button>
              <Button onClick={() => panel('party')}>Đồng hành</Button>
              <Button onClick={() => panel('journal')}>Nhân vật</Button>
            </div>
          )}
          <div className="world-row">
            <Button onClick={() => openPage('settings')}>{t('common.settings')}</Button>
            {!duel && !run && !apart && hero.journey?.active && hero.journey.friends && (
              <Button onClick={() => openPage('community', 'Riêng tư')}>Riêng tư</Button>
            )}
            <Button onClick={exit}>{t('world.leave')}</Button>
          </div>
          <ControlList touch={touch} controls={controlsIn(v, t)} />
          {!apart && (
            <>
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
          )}
        </>
      );
    return <WorldAdventure {...fields} first={first.current} hall={hall} page={page} tab={tab} open={openPage} near={game?.near} track={track} />;
  };
  // Keep the warning attached to the stationary boss bar, out of the lower combat area.
  const byWarden = guardian?.kind === 'warden' && !trying && !gate && !run && !duel;
  const announcement = notice && !modal && (
    <Notice key={notice.text} refused={notice.refused} stature={!!hero && hasStature(hero)}>
      {notice.text}
    </Notice>
  );
  const ready = !!fields;
  // Input must be active on the first visible HUD frame, including after a reconnect.
  useLayoutEffect(() => {
    if (game) game.menu = !ready || modal;
  }, [game, modal, ready]);
  const two = !!second && offered && !menu;
  useLayoutEffect(() => {
    if (game) game.choosing = pausing;
  }, [game, pausing]);
  useLayoutEffect(() => {
    if (game) game.lingers = apart && !!result;
  }, [game, apart && !!result]);
  useLayoutEffect(() => {
    if (game) game.offersTwo = two;
  }, [game, two]);
  useEffect(() => {
    if (!flags.keys || !hero || !ready || choice || touch) return;
    const news = tidings(hero.xp > 0, v);
    if (news) notes.current!.add(`${news.title(t)} · ${news.line(t)}`, SAVED, news.read);
  }, [ready, !!choice, touch, !!pad]);
  return (
    <main lang="vi">
      <div className="stage world-stage" ref={host} />
      <div
        className="ui world field"
        data-preview={frame?.areaPreview}
        data-large={frame?.areaPreview && large}
        data-touch={touch}
        data-pad={pad ?? undefined}
        data-keys={flags.keys || undefined}
        data-warning={warning}
        data-danger={!!alert || undefined}
        data-folded={folded || apart || undefined}
        data-boss={(strong && hero?.journey?.active) || undefined}
      >
        {lost ? (
          <div className="failure" role="alert">
            <h1 className="failure__title display">Đang khôi phục hình ảnh</h1>
            <p className="failure__message">Thế giới vẫn tiếp diễn. Bạn sẽ trở lại ngay khi hình ảnh sẵn sàng.</p>
            <Button primary onClick={() => location.reload()}>
              {t('carried.reload')}
            </Button>
          </div>
        ) : blocked ? (
          <Sheet title="Bến Đèn" touch={touch}>
            <p>{v(blocked)}</p>
            {!elsewhere && (
              <Button primary onClick={() => location.assign(location.pathname + '?world')}>
                Vào lại
              </Button>
            )}
            {elsewhere && (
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
              aria-label={t('glossary.world')}
              inert={modal}
              aria-hidden={modal || undefined}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
            >
              <Readout {...fields} offline={offline} loss={loss} bladePhase={(i) => game.bladePhase(i)} open={trying ? undefined : () => panel('journal')} />
              <Commands
                {...fields}
                touch={touch}
                trying={trying}
                invite={hero.journey?.wallet?.deal ? 'Trao tay' : team?.invite || friends?.from ? 'Có lời mời' : undefined}
                mute={game.mute}
                refused={refused}
                actors={actors}
                act={(k) => {
                  if (k === 'mute') hot.current(k);
                  else if (k === 'help' || k === 'forge' || k === 'party' || k === 'map') panel(k);
                  else game.input.press(k);
                }}
              />
              {!trying && !apart && !(frame.areaPreview && (duel || stale)) && (
                <Companions {...fields} actors={actors} team={team} ping={ping} open={(id) => openPage('party', id)} />
              )}
              {trying ? (
                <div className="hub-lesson">{craftsmen[choice!.calling!].name} · Đỡ khi vòng đỏ khép lại</div>
              ) : apart && duel ? (
                fights?.match && <Plate match={fights.match} duel={duel} self={self} foe={actors.find((a) => a.id === duel.opponents[0])} />
              ) : (
                <>
                  <Dial
                    label="Định hướng"
                    opens={apart ? t('glossary.arena') : 'Bản đồ'}
                    open={() => panel('map')}
                    hint={flags.keys && !touch && !apart && <ActionHint action="map" />}
                    place={
                      practice
                        ? practice.scene?.title ?? v(lessons[practice.step])
                        : apart
                          ? t('glossary.arena')
                          : duel
                            ? duel.war
                              ? 'Giữ đèn'
                              : 'Tỉ thí'
                            : run
                              ? run.kind === 'hunt'
                                ? t('hunts.title')
                                : expeditions[run.kind].name
                              : (placeName ?? (frame.area === 'shore' ? 'Bến Đèn' : 'Băng Hồ'))
                    }
                  >
                    {!folded && !apart && <Compass {...fields} actors={actors} dest={dest} ping={ping} team={team} />}
                  </Dial>
                  <div className="hud__status hub-goal">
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
                    ) : hunt && dest ? (
                      <button className="wave__detail world-track" onClick={() => openPage('hunts')}>
                        <span className="wave__season display-italic">{dest.label}</span>
                        <span>
                          {hunt.phase === 'walk' ? (
                            <>
                              <i style={{ transform: 'rotate(' + (-toward(self, dest) + Math.PI) + 'rad)' }}>
                                <Mark of="up" />
                              </i>{' '}
                              {Math.ceil(distance(self, dest))} m
                            </>
                          ) : (
                            t('hunts.leave')
                          )}
                        </span>
                      </button>
                    ) : run && run.kind !== 'hunt' ? (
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
                              <>{errand === 'map' ? 'Xem đường' : 'Đi tới'} {!touch && <ActionHint action="interact" />}</>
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
                    <p className="rank__goal" data-scene={!!practice?.scene}>
                      {practice?.demo || practice?.scene
                        ? practice.scene
                          ? practice.scene.hint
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
                            : apart
                              ? search
                                ? search.wide
                                  ? [t('arena.apart', { n: gapOf(search.might, search.wide.might) }), t('arena.lasts', { n: remaining(search.wide, frame.tick) })]
                                      .map(whole)
                                      .join('\u00a0· ')
                                  : t('arena.searching') + ' · ' + clock((frame.tick - search.since) / HZ)
                                : fights && t('arena.rooms', { on: fights.rooms.on, limit: fights.rooms.limit })
                            : friends?.from && !run && !frame.lobby
                              ? t(friends.from.even ? 'arena.asksEven' : 'arena.asks', { name: friends.from.name })
                            : frame.challenge?.from
                              ? 'Có lời mời tỉ thí'
                              : hunt
                                ? huntTask(t, hunt, self.hp > 0)
                              : run && run.kind !== 'hunt'
                                ? self.hp
                                  ? run.shield
                                    ? (run.lord ? t('lords.wait') : 'Phá thế') + ' · ' + run.alive + ' người'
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
                                        : manual && !trip
                                        ? 'Đã ghim'
                                        : (frame.petHint ?? v(task))}
                    </p>
                  </div>
                </>
              )}
              {!trying && guardian && !gate && !rift && !(apart && duel) && (
                <LordBar
                  short={!run && !duel && guardian.kind !== 'warden'}
                  foes={foes.map((a) => ({
                    id: a.id,
                    name: called(a),
                    phase: a.kind === 'warden' ? challenge?.phase : undefined,
                    hp: a.hp / a.max,
                    text: String(a.hp),
                  }))}
                  line={
                    duel
                      ? duel.count
                        ? 'Bắt đầu sau ' + duel.count + ' giây'
                        : duel.war
                          ? 'Giữ đèn · ' + duel.score.join(' – ')
                          : v('Đỡ khi đường kiếm khép lại')
                      : hunt
                        ? lordTip(t, hunt)
                      : run && run.kind !== 'hunt'
                        ? run.hint
                        : guardian.kind !== 'warden'
                          ? null
                          : fieldHint(challenge)
                  }
                >
                  {byWarden && announcement}
                </LordBar>
              )}
              {rift && <RiftStrip rift={rift} hero={hero} />}
              {frame.areaPreview && !rift && frame.area === 'shore' && (!guardian || gate) && !run && !duel && !practice && !trying && (
                <WorldGate gate={frame.gate} self={self} v={v} unit={martial ? 'tu vi' : 'XP'} breaker={current(hero).pair.includes('crush')} />
              )}
              {gate && !rift && !frame.areaPreview && (
                <section className="boss hub-gate">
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
                        {frame.gate.open ? 'Mở' : 'Phá khóa ' + frame.gate.cracks + '/4'}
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
              {fights?.match && duel && duel.count > 0 && !pausing && <Found match={fights.match} duel={duel} me={self.id} />}
              {fights?.match && duel && pausing && <Pause {...{ hero, duel, send }} match={fights.match} me={self.id} />}
              {!modal && alarm}
              {!byWarden && announcement}
              {trying && (
                <div className="world-actions">
                  <button className="button display" onClick={stage}>
                    Thôi thử
                    {!touch && <KeyHint pad="start">Esc</KeyHint>}
                  </button>
                </div>
              )}
              {!trying && !soul && !!actions.length && offered && self.hp > 0 && (
                <div className="world-actions">
                  {actions.map(([id, name], i) => (
                    <button className="button display" key={id} onClick={() => interact(id)}>
                      {id === 'travel' && gathering ? 'Tập hợp nhóm' : v(name)}
                      {i === 0 && !touch && !errand && <ActionHint action="interact" />}
                      {i === 1 && second && !touch && <SecondHint />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {soul && !modal && <SoulScene taken={soul} close={endScene} />}
            {result && (
              <Result
                key={result.id}
                {...{ hero, touch, busy, send, exit }}
                last={result}
                me={self.id}
                counted={blows.current.of(result)}
                view={apart ? fights : undefined}
                open={!menu && !status && !stale && !frame.dead}
                level={arms.level}
                notice={notice}
                called={!!asked}
                safety={
                  !apart && (
                    <>
                      {watching()}
                      {alarm}
                    </>
                  )
                }
                close={closeResult}
                shift={game.shiftForSheet}
              />
            )}
            {touch && <RotateTip mode="world" hidden={modal || (strong && !frame.areaPreview)} />}
            {!modal && touch && (
              <div className="touch" key={String(portrait)}>
                <Stick input={game.input} />
                <div className="touch__buttons" data-slots={flags.keys || undefined} data-named={!!craft || undefined} role="group" aria-label="Tác chiến">
                  <Refusal frame={frame} self={self} touch refused={refused} />
                  {!trying && !flags.keys && (
                    <TouchButton icon={apart ? 'party' : 'map'} className="thumb--formation" onPress={() => panel('map')}>
                      {apart ? t('glossary.arena') : 'Bản đồ'}
                    </TouchButton>
                  )}
                  <TouchButton
                    icon={blow}
                    glyph={<Icon name={blow} brushed />}
                    className="thumb--slash"
                    onPress={() => game.input.press('slash')}
                  >
                    {v('Chém')}
                  </TouchButton>
                  {skillsShown(frame, self, true, actors).map(({ slot, id, rest, lacks, ready, lit }) => {
                    const { icon, label } = face(id, calling, craft, t, v, 'short', lacks && slot),
                      Rings = craft && looks[calling].gauges?.[slot];
                    return (
                      <SkillButton
                        key={slot}
                        input={game.input}
                        slot={slot}
                        icon={icon}
                        glyph={<Icon name={icon} brushed />}
                        className={'thumb--volley' + (lit ? ' thumb--lit' : '')}
                        ready={ready}
                        lacks={!!lacks}
                        crest={
                          <>
                            {Rings && <Rings craft={craft} />}
                            <Countdown ticks={rest} />
                          </>
                        }
                      >
                        {label}
                      </SkillButton>
                    );
                  })}
                  <TouchButton
                    icon="dash"
                    glyph={<Icon name="dash" brushed />}
                    className="thumb--dash"
                    ready={dashReady(frame, self)}
                    crest={<Countdown ticks={dashIn(frame, self)} />}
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
                  watch={frame.areaPreview && watching()}
                  waiting={!!status || stale}
                  busy={busy}
                  notice={
                    frame.dead
                      ? { text: frame.fallen ?? 'Đã gục · Đóng để hồi sinh' }
                      : menu === 'map' && notice?.text === ping?.text
                        ? undefined
                        : notice
                  }
                  title={v({ ...titles, help: t(apart ? 'glossary.arena' : 'glossary.world'), arena: t('glossary.arena'), settings: t('common.settings'), relics: t('relics.title'), hunts: t('hunts.title'), boards: t('glossary.leaderboard'), profile: t('ladders.title'), tasks: t('tasks.title'), map: frame.area === 'shore' ? 'Bến Đèn' : 'Băng Hồ' }[pages.at(-1)!.page])}
                  at={pages.at(-1)}
                  groups={flags.hub ? { all: groupsIn(chapter), at: groupAt(chapter, pages), enter: (group) => go(() => way.enter(group)) } : undefined}
                  className={pages.at(-1)!.page === 'market' ? 'hub-market' : undefined}
                  close={back}
                  shift={game.shiftForSheet}
                  wide={['skills', 'traits', 'stats'].includes(pages.at(-1)!.page)}
                  left={!!atStone && ['near', 'calling', 'realm'].includes(pages.at(-1)!.page)}
                  safety={
                    <>
                      <Readout {...fields} offline={offline} loss={loss} sheet />
                      {alarm}
                    </>
                  }
                  resume={leave}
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
