import { randomUUID } from 'node:crypto';
import { closed, equippedArt, placeWard, type Art, type Shown, type Walk } from '../../src/world/arts';
import { canSpread, current, familyName, freshHero, requireRule, type Hero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { unlock } from '../../src/world/journey';
import { HZ, key, neutral, type Effect } from '../../src/world/protocol';
import type { Rune } from '../../src/world/runs';
import type { Saying } from '../../src/world/say';
import { bruteCamp, camps, distance, offset, pt, toward, trees, type Point } from '../../src/world/shore';
import type { Staging, Training } from '../../src/world/teaching';
import { threatened } from '../../src/world/telegraph';
import { equip, Zone, type Mob } from '../../src/world/zone';

export type Pupil = {
  id: string;
  name: string;
  latency: number;
  auto: boolean;
  /** Inherited from the owning dojo. Never copied to the borrowed hero. */
  areaPreview?: boolean;
  /** Missing while there is no choice of a calling. */
  calling?: Calling;
};
/** The three sets of the plan, all in +0 gear. An empty slot is tried with the set of the first art. */
const sets = {
  body: { root: 'focus', weapon: 'sun', charm: 'coal', pair: ['slash', 'crush'] },
  breath: { root: 'pursuit', weapon: 'mist', charm: 'pearl', pair: ['pierce', 'slash'] },
  ward: { root: 'focus', weapon: 'mist', charm: 'pearl', pair: ['crush', 'pierce'] },
} as const;
/** The loan of a scene. Nothing in it comes from the pupil, so a wealthy one has no easier lesson. */
export function lend({ name, calling }: Pupil, art: Art | 'none'): Hero {
  const h = freshHero(name, calling),
    { pair, ...set } = sets[art === 'none' ? 'body' : art];
  h.xp = 20315;
  h.rootKnown = true;
  h.owned = ['link', 'sun', 'mist', 'coal', 'pearl', 'anchor', 'form'];
  h.mastery = { slash: 240, pierce: 240, crush: 240 };
  h.quests.push('test-slash');
  Object.assign(h.presets[0], set, { pair: [...pair] });
  // The set is lent for the way the pupil fights in, so there is no other one to change from.
  if (calling) h.worn = calling;
  unlock(h, ['realm', 'arts', ...(calling ? (['classes'] as const) : [])], h.xp);
  const b = h.journey!.arts!;
  Object.assign(b, { lessons: { body: 3, breath: 5, ward: 3 }, bonds: ['slash'] });
  b.kits[0] = { art, alternate: false, bond: 'slash' };
  return h;
}
/** Grass without bamboo or a post, out of reach of the safe light of the dock. */
export const meadow = pt(-30, -10);
export const north = Math.PI;
/** A post of the bell coast, where no bamboo falls into the lesson. */
const post = 'camp6',
  stake = camps[6];
export const unbreakable = 9999;
/** What the rules made of a blow for the pupil. */
export type Answer = 'guard' | 'early' | 'dodge' | 'hit' | 'slip' | 'away';
export const near = (p: Point, q: Point, d: number) => distance(p, q) <= d;
/** What the ferryman says after a lesson that was known already. */
const thanks: Record<Art, string> = {
  body: 'Có con đứng cạnh, ta không phải lùi.',
  breath: 'Con lướt nhẹ thế, đò ta không chòng chành.',
  ward: 'Dấu của con đứng vững hơn cọc neo của ta.',
};

/** A private stretch of shore with a borrowed swordsman and one task. The rules of the open world run in it unchanged.
 * A subclass lays it out and reads from what happened, never from the keys, whether the task is done. */
export abstract class Scene {
  readonly z: Zone;
  readonly p: Fighter;
  readonly end: number;
  /** Lines that have not been sent yet. */
  readonly told: string[] = [];
  walk?: Walk;
  /** Why the pupil may not stay. A switch that goes off closes the scene. */
  why: (h: Hero) => Saying | undefined = (h) => closed(h, this.art, this.step);
  /** What it proves beside a lesson and a walk. */
  gain?: Partial<Shown>;
  /** Said when it was solved and there was nothing left to write down. */
  parting = 'Làm được rồi · Bài này đã học';
  protected friend?: Fighter;
  /** A narrow way. Whoever steps off it is put back to where the scene began. */
  protected lane?: Staging['lane'];
  /** With the ferryman there, the blows meant for the pupil are meant for him. */
  protected shields = true;
  protected hint = '';
  protected volley: string[] = [];
  protected abstract readonly title: string;
  private over = 0;
  private quiet = 0;
  private solved = false;
  constructor(
    readonly pupil: Pupil,
    readonly start: number,
    readonly art: Art | 'none',
    readonly step: number | undefined,
    protected readonly center: Point,
    protected readonly at: Point,
    hero: Hero,
    seconds = 90,
  ) {
    const z = (this.z = new Zone('shore', randomUUID(), pupil.areaPreview));
    z.t = start;
    z.mobs.clear();
    this.end = start + seconds * HZ;
    const p = (this.p = z.join(pupil.id, hero, at));
    z.onVolley = (caster, targets) => {
      if (caster === p) this.volley = targets.map((m) => m.id);
    };
    Object.assign(p, { latency: pupil.latency, auto: false, session: true, face: north });
    p.lastInput = p.lastActive = z.t;
  }
  /** Reads one tick. True once the task is done. */
  protected abstract judge(events: Effect[]): boolean;
  protected marks(): Rune[] {
    return [];
  }
  protected acts(): [string, string][] {
    return [];
  }
  act(_: string) {
    requireRule(false, 'Chưa làm được lúc này');
  }
  /** A lesson can be missed as often as needed. A road may end with a fall, and the pupil may cut without keys. */
  protected get road() {
    return !!this.walk;
  }
  /** Where the ferryman stands. */
  protected seat(): Point {
    return offset(this.p, Math.PI / 2, 1.7);
  }
  /** The ferryman takes part. He cannot be hurt, so the lesson stays the pupil's own. */
  accompany() {
    const friend = (this.friend = this.z.join('ferryman', freshHero('Người lái đò'), this.seat()));
    Object.assign(friend, { auto: false, immune: Infinity, cool: Infinity, face: this.p.face });
    this.parting = 'Người lái đò · ' + thanks[this.art === 'none' ? 'body' : this.art];
  }
  get late() {
    return !this.over && this.z.t >= this.end;
  }
  /** The pupil has walked away from the lesson. */
  get left() {
    return distance(this.p, this.center) > 26;
  }
  view(): Training {
    const { z, p } = this;
    const scene: Staging = {
      title: this.title,
      hint: this.hint,
      pair: [...current(p.hero).pair],
      marks: this.marks(),
      acts: this.over ? [] : this.acts().map(([id, name]) => ['study:do:' + id, name]),
      bearer: this.friend?.id,
      lane: this.lane,
    };
    return {
      ...{ id: z.epoch, step: 0, form: 0, response: false, progress: 0, scene },
      left: Math.max(0, Math.ceil((this.end - z.t) / HZ)),
    };
  }
  protected foe(kind: 'husk' | 'brute', at: Point, hp?: number): Mob {
    const m = this.z.spawn(kind, at);
    if (hp) m.max = m.hp = hp;
    m.next = this.z.t + 2 * HZ;
    return m;
  }
  /** Stands where it is and does nothing. */
  protected root(m: Mob) {
    return Object.assign(m, { next: Infinity, until: this.end + 9 * HZ });
  }
  /** Comes for the pupil, also from farther than a wild one would. */
  protected set(m: Mob) {
    Object.assign(m, { until: 0, target: this.p.id, lock: this.z.t + HZ });
  }
  /** Says what to change. It stays on the screen, and the same words are not sent again at once. */
  protected tell(text: string) {
    if (this.hint === text && this.z.t < this.quiet) return;
    this.hint = text;
    this.quiet = this.z.t + 4 * HZ;
    this.told.push(text);
  }
  /** The last blow stays in the picture for a moment before the pupil is back at the dock. */
  protected finish(solved: boolean, ticks = HZ) {
    this.solved = solved;
    this.over = this.z.t + ticks;
    for (const m of this.z.mobs.values()) Object.assign(m, { warn: 0, next: Infinity });
  }
  /** Until the second button has done what it was used for: the blades have landed, or the circles gone off. */
  protected get busy() {
    const { flying, rings } = this.z;
    return !!flying.length || rings.some((r) => !r.beat);
  }
  /** Whether it was used on two at once. */
  protected get parted() {
    return this.p.calling === 'seal'
      ? this.z.rings.length > 1
      : this.volley.length === 2 && this.volley[0] !== this.volley[1];
  }
  /** Back to the start with nothing open, as after a walk there. */
  protected back() {
    const { z, p, at } = this;
    Object.assign(p, { x: at.x, z: at.z, endDash: z.t, hitAt: 0, comboUntil: 0 });
    Object.assign(p.artState, { turn: -1, chase: -1 });
  }
  private get off() {
    const { lane, p } = this;
    if (!lane) return false;
    const way = toward(lane.from, lane.to);
    return Math.abs((p.x - lane.from.x) * Math.cos(way) - (p.z - lane.from.z) * Math.sin(way)) > lane.half;
  }
  /** Undefined while it goes on, then whether the task was done. */
  advance(): boolean | undefined {
    const { z, p } = this,
      from = z.events.length;
    if (!this.road) p.input.keys &= ~key.auto;
    const { friend, over } = this;
    if (friend && this.shields)
      for (const m of z.mobs.values()) if (m.target === p.id) Object.assign(m, { target: friend.id, lock: Infinity });
    z.step();
    // Nothing in here is worth anything outside.
    z.settlements.length = 0;
    for (const m of z.mobs.values()) if (!m.hp) m.respawn = 0;
    if (!over && this.off) {
      this.tell('Bước khỏi lối hẹp · Chỉ tiến lùi trong hai vạch');
      this.back();
    }
    if (!over && this.judge(z.events.slice(from)) && !this.over) this.finish(true);
    if (!this.over && !this.road && p.hp < 50) p.hp = p.max;
    if (over && z.t >= over) return this.solved;
  }
  /** Whoever fell is lent a second breath to walk home with, so the screen of a real death never shows. */
  protected rise() {
    const { p } = this;
    if (!p.dead) return;
    p.dead = 0;
    p.hp = 1;
    p.until = this.z.t;
  }
  shown(solved: boolean): Shown | undefined {
    const { art, step, walk, z, pupil, gain } = this;
    if (!solved && !walk) return;
    return { id: pupil.id, attempt: z.epoch, art, step: solved ? step : undefined, walk, ...(solved ? gain : {}) };
  }
}

/** One Thạch quỷ alone with the pupil. It waits after each blow, so there is time to answer and to read the line. */
export abstract class Duel extends Scene {
  protected readonly brute: Mob;
  private due = 0;
  constructor(
    pupil: Pupil,
    start: number,
    art: Art,
    step: number | undefined,
    center: Point,
    at: Point,
    stands: Point,
    hero?: Hero,
  ) {
    super(pupil, start, art, step, center, at, hero ?? lend(pupil, art));
    this.brute = this.foe('brute', stands, unbreakable);
  }
  protected abstract struck(answer: Answer): boolean;
  private answer(events: Effect[]): Answer {
    const { p, brute } = this,
      own = events.filter((e) => e.x === p.x && e.z === p.z),
      parry = own.find((e) => e.type === 'parry');
    if (parry) return parry.amount === undefined ? 'dodge' : parry.amount ? 'guard' : 'early';
    if (own.some((e) => e.hurt)) return 'hit';
    return threatened(brute, p, true) ? 'slip' : 'away';
  }
  protected judge(events: Effect[]) {
    const { z, brute, due } = this;
    this.due = brute.warn;
    if (!due || z.t < due) return false;
    // The next blow comes when both have settled, and the breath of Tĩnh Thủy is ready again for it.
    this.p.cool = z.t;
    const done = this.struck(this.answer(events));
    if (!done) brute.next = Math.max(brute.next, z.t + 2 * HZ);
    return done;
  }
}
export const misread: Record<'early' | 'hit' | 'slip' | 'away', string> = {
  early: 'Đỡ hơi sớm · Chờ vòng khép sát rồi chém',
  hit: 'Trúng đòn · Chém ngay khi vòng vừa khép',
  slip: 'Bài này không lướt · Đứng lại mà đỡ',
  away: 'Đòn không tới · Đứng trong tầm nó rồi đỡ',
};
class Stand extends Duel {
  title = 'Thủ thế';
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'body', 0, meadow, meadow, offset(meadow, north, 6));
    this.hint = 'Đứng trong vòng · Chém khi vòng đỏ vừa khép';
  }
  override marks() {
    return [{ ...meadow, label: 'Chỗ đứng', done: false }];
  }
  struck(answer: Answer) {
    const stood = near(this.p, meadow, 1.9);
    if (answer === 'guard' && stood) return true;
    const moved = answer === 'guard' || !stood;
    this.tell(moved ? 'Đã rời chỗ · Về trong vòng rồi đỡ' : misread[answer === 'dodge' ? 'slip' : answer]);
    return false;
  }
}
/** The stalk east of the clearing's middle, and a place from which it stands on the left, where no cut at the brute
 * in the north reaches it. */
const trunk = bruteCamp * 3 + 1,
  // Fists do not reach as far as a sword.
  beside = (c?: Calling) => offset(trees[trunk], Math.atan2(2.8, -0.5), c === 'fist' ? 2.33 : Math.hypot(2.8, 0.5));
class Steer extends Duel {
  title = 'Xoay kiếm';
  private open = 0;
  constructor(pupil: Pupil, start: number) {
    const at = beside(pupil.calling);
    super(pupil, start, 'body', 1, at, at, offset(at, north, 3.6));
    this.hint = 'Đỡ chuẩn, chém ba nhát · Nhát ba đẩy cần sang thân tre';
  }
  override marks() {
    return [{ ...pt(trees[trunk].x, trees[trunk].z), label: 'Thân tre', done: false }];
  }
  struck(answer: Answer) {
    if (answer === 'guard') {
      this.brute.next = this.z.t + 5 * HZ;
      this.open = this.p.artState.turn;
      // The three cuts are counted from the guard on.
      this.p.comboUntil = 0;
    } else this.tell(misread[answer === 'dodge' ? 'slip' : answer]);
    return false;
  }
  override judge(events: Effect[]) {
    super.judge(events);
    const { z, p } = this,
      stalk = z.stalks[trunk],
      swing = events.find((e) => e.type === 'swing');
    if (swing && p.artState.cut === 'thrust') {
      this.open = 0;
      if (stalk.owner === p.id && stalk.lands > z.t) {
        this.finish(true, stalk.lands - z.t + HZ / 2);
        return true;
      }
      this.tell('Nhát ba lệch thân tre · Đẩy cần sang trái rồi chém');
    } else if (this.open && z.t > this.open) {
      this.open = 0;
      this.tell('Quá bốn giây · Đỡ lại rồi chém liền ba nhát');
    } else if (stalk.lands === z.t) this.tell('Tre đổ chưa do nhát ba · Đã dựng lại');
    if (stalk.back > z.t && stalk.lands < z.t - HZ / 2) stalk.back = 0;
    return false;
  }
}
class Lead extends Duel {
  title = 'Dẫn nện';
  private readonly stake = offset(meadow, -Math.PI / 2, 2.4);
  /** He stands where the post was, and the slam still has to be led by the pupil. */
  override shields = false;
  override accompany() {
    super.accompany();
    Object.assign(this.brute, { target: this.p.id, lock: Infinity });
  }
  override seat() {
    return this.stake;
  }
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'body', 2, meadow, offset(meadow, -Math.PI / 2, 6), meadow);
    this.hint = 'Dụ nó nện quay lưng về cọc · Chốt hướng rồi hãy bước ra';
  }
  override marks() {
    return [{ ...this.stake, label: 'Cọc', done: false }];
  }
  override judge(events: Effect[]) {
    // It is rooted beside the post, so only the side one comes from decides where the slam goes.
    Object.assign(this.brute, meadow);
    if (this.brute.anim === 'move') this.brute.anim = 'idle';
    return super.judge(events);
  }
  struck(answer: Answer) {
    const spared = !threatened(this.brute, this.stake, true);
    if (spared && ['away', 'slip', 'dodge'].includes(answer)) return true;
    this.tell(
      answer === 'hit'
        ? 'Trúng đòn · Rời dải đỏ ngay khi nó chốt hướng'
        : !spared
          ? 'Nện trúng cọc · Vòng sang phía bên kia rồi dụ lại'
          : 'Bài này không đỡ · Bước khỏi dải đỏ',
    );
    return false;
  }
}
export const undodged = {
  guard: 'Đỡ được, nhưng bài này cần lướt',
  early: 'Đỡ được, nhưng bài này cần lướt',
  hit: 'Trúng đòn · Lướt ngay khi vòng vừa khép',
  slip: 'Lướt hơi sớm · Chờ vòng khép thêm một nhịp',
  away: 'Đã ra khỏi đòn · Lướt xuyên qua nó lúc vòng khép',
};
class Slip extends Duel {
  title = 'Cảm Khí';
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'breath', 0, meadow, meadow, offset(meadow, north, 6));
    this.hint = 'Lướt xuyên qua đòn khi vòng đỏ vừa khép';
  }
  struck(answer: Answer) {
    if (answer === 'dodge') return true;
    this.tell(undodged[answer]);
    return false;
  }
}
/** A dodge, and then both swords for the one who struck, past somebody who stands closer. */
class Chase extends Duel {
  title = 'Dẫn Khí';
  private open = 0;
  private sent = false;
  constructor(pupil: Pupil, start: number, step = 1, hero?: Hero) {
    super(pupil, start, 'breath', step, meadow, meadow, offset(meadow, north, 6), hero);
    this.foe('husk', offset(meadow, 1.2, 4), unbreakable).next = Infinity;
    this.hint = 'Né đúng rồi phóng kiếm trong bốn giây';
  }
  override marks() {
    const { x, z } = this.brute;
    return [{ x, z, label: 'Kẻ ra đòn', done: this.open > 0 }];
  }
  struck(answer: Answer) {
    if (answer === 'dodge') {
      this.open = this.p.artState.chase;
      this.p.cast = this.z.t;
      this.brute.next = this.z.t + 5 * HZ;
    } else this.tell(undodged[answer]);
    return false;
  }
  protected missed() {
    return 'Kiếm bay về kẻ gần nhất · Né đúng trước rồi phóng';
  }
  override judge(events: Effect[]) {
    super.judge(events);
    const { z, p, brute } = this;
    if (events.some((e) => e.type === 'cast')) {
      const aimed = this.volley.length === 2 && this.volley.every((id) => id === brute.id);
      // Near enough, the ordinary rule finds the brute as well. The lesson is the art.
      this.sent = this.open > 0 && aimed && !!equippedArt(p.hero);
      if (!this.sent) this.tell(this.missed());
      this.open = 0;
      p.cast = Math.min(p.cast, z.t + HZ);
    } else if (this.open && z.t > this.open) {
      this.open = 0;
      this.tell('Quá bốn giây · Né lại rồi phóng ngay');
    }
    return this.sent && !!z.hits.get(brute)?.some((h) => h.family);
  }
}
/** The charm has been changed and the bonded family put away. Only one of the two matters. */
class Bond extends Chase {
  override title = 'Dưỡng Kiếm';
  constructor(pupil: Pupil, start: number) {
    const h = lend(pupil, 'breath');
    Object.assign(h.presets[0], { charm: 'coal', pair: ['pierce', 'crush'] });
    super(pupil, start, 4, h);
    this.hint = 'Bùa đã đổi, ' + familyName.slash + ' đang cất · Tìm lại Truy Ảnh, né rồi phóng';
  }
  private get worn() {
    return current(this.p.hero).pair.includes('slash');
  }
  override acts(): [string, string][] {
    return [['pair', (this.worn ? 'Cất ' : 'Đeo ') + familyName.slash]];
  }
  override act(id: string) {
    if (id !== 'pair') return super.act(id);
    const h = structuredClone(this.p.hero);
    h.presets[0].pair = this.worn ? ['pierce', 'crush'] : ['pierce', 'slash'];
    // What is lent knows no feature, but the pupil keeps the keys he came with.
    const { skilled } = this.p;
    equip(this.p, h);
    this.p.skilled = skilled;
    this.hint = this.worn
      ? 'Bản mệnh theo họ kiếm, không theo bùa · Né rồi phóng'
      : 'Họ bản mệnh đang cất · Truy Ảnh tạm ngưng';
  }
  override missed() {
    return this.worn ? super.missed() : 'Truy Ảnh tạm ngưng · Đeo lại ' + familyName.slash;
  }
}
/** Two who hold a way and do not strike. The pupil chooses between gathering and splitting before the volley. */
class Paths extends Scene {
  title = 'Hành Khí';
  private readonly foes: Mob[];
  private aimed?: string[];
  constructor(
    pupil: Pupil,
    start: number,
    private readonly both: boolean,
  ) {
    super(pupil, start, 'breath', both ? 3 : 2, meadow, meadow, lend(pupil, 'breath'));
    // The loan arrives with the wrong one of the two.
    current(this.p.hero).spread = !both;
    this.foes = [offset(meadow, north, 7), offset(meadow, north - 0.75, 9)].map((at) =>
      this.root(this.foe('husk', at, unbreakable)),
    );
    this.hint = both ? 'Hai lối đều bị chắn · Một lượt phóng giữ cả hai' : 'Một kẻ chắn lối · Dồn cả hai kiếm vào nó';
  }
  override marks() {
    const names = this.both ? ['Lối một', 'Lối hai'] : ['Kẻ chắn lối'];
    return names.map((label, i) => ({ x: this.foes[i].home.x, z: this.foes[i].home.z, label, done: false }));
  }
  override acts(): [string, string][] {
    return [['spread', current(this.p.hero).spread ? 'Gom kiếm' : 'Chia kiếm']];
  }
  override act(id: string) {
    if (id !== 'spread') return super.act(id);
    const set = current(this.p.hero);
    requireRule(canSpread(this.p.hero), 'Cần 240 thông thạo');
    set.spread = !set.spread;
    this.hint = set.spread ? 'Đang chia · Mỗi kiếm một đích' : 'Đang gom · Hai kiếm một đích';
  }
  judge(events: Effect[]) {
    const { z, foes, both } = this;
    if (events.some((e) => e.type === 'cast')) this.aimed = this.volley;
    if (events.some((e) => e.type === 'swing') && foes.some((m) => z.hits.has(m)))
      this.tell('Lần này giữ xa · Dùng Phi kiếm');
    if (!this.aimed || z.flying.length) return false;
    const [a, b] = this.aimed;
    this.aimed = undefined;
    this.p.cast = z.t;
    if (a && b && (both ? a !== b : a === foes[0].id && b === a)) {
      for (const m of both ? foes : [foes[0]]) {
        m.hp = 0;
        z.emit('death', m);
      }
      return true;
    }
    this.tell(
      both
        ? 'Còn một lối bỏ trống · Chia kiếm rồi phóng lại'
        : 'Kiếm bị chia lẻ · Gom kiếm, đứng gần kẻ chắn lối hơn',
    );
    return false;
  }
}
/** Around a post of the open. The ward can be set only while nobody has struck yet. */
export abstract class Post extends Scene {
  protected foes: Mob[] = [];
  protected get ward() {
    const w = this.p.artState.ward;
    return w && w.until > this.z.t ? w : undefined;
  }
  protected lay(id: string) {
    const { p, z } = this;
    p.artState.ward = placeWard(p.hero, { area: 'shore', x: p.x, z: p.z }, id, z.t, HZ);
  }
}
class Early extends Post {
  title = 'Nét đầu';
  private calm = 0;
  private again = 0;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'ward', 0, stake, offset(stake, 0, 3), lend(pupil, 'ward'));
    this.arrange();
  }
  /** They stand and wait. The one who sets the ward in time chooses when it begins. */
  private arrange() {
    const { z, p } = this;
    for (const m of this.foes) z.mobs.delete(m.id);
    this.foes = [-0.25, 0.25].map((side) => this.root(this.foe('husk', offset(stake, north + side, 11), unbreakable)));
    this.calm = z.t + 15 * HZ;
    this.again = 0;
    Object.assign(p, offset(stake, 0, 3), { combat: 0, face: north });
    p.artState.ward = undefined;
    this.hint = 'Đường còn yên · Đặt Trấn Lộ ở cọc trước khi chúng tới';
  }
  override marks() {
    return [{ ...stake, label: 'Cọc', done: !!this.ward }];
  }
  override acts(): [string, string][] {
    return this.calm ? [['ward', 'Đặt Trấn Lộ']] : [];
  }
  override act(id: string) {
    if (id !== 'ward') return super.act(id);
    requireRule(this.calm && this.p.combat <= this.z.t, 'Hãy thoát giao tranh trước');
    this.lay(post);
    this.hint = 'Dấu đã đặt · Đón chúng trong 6 m quanh cọc';
    this.wake();
  }
  private wake() {
    this.calm = 0;
    for (const m of this.foes) {
      this.set(m);
      m.next = this.z.t + 2 * HZ;
    }
  }
  private miss(text: string) {
    this.tell(text);
    this.again = this.z.t + 4 * HZ;
  }
  judge(events: Effect[]) {
    const { z, p, foes, ward } = this;
    if (this.again) {
      if (z.t >= this.again) this.arrange();
      return false;
    }
    if (this.calm) {
      if (z.t < this.calm && foes.every((m) => !z.hits.has(m) && distance(p, m) > 6)) return false;
      this.wake();
    }
    if (!ward) {
      this.miss('Đã giao tranh, không đặt được dấu nữa · Đặt từ lúc đường còn yên');
      return false;
    }
    const met =
      foes.some((m) => z.hits.has(m)) || events.some((e) => e.hurt || (e.type === 'parry' && near(e, p, 0.1)));
    if (met && near(p, ward, 6)) return true;
    if (met) this.miss('Đứng xa cọc quá · Đón chúng trong 6 m quanh dấu');
    return false;
  }
}
class Hold extends Post {
  title = 'Giữ lối';
  private aimed?: { parted: boolean; inside: boolean };
  private held = 0;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'ward', 2, stake, offset(stake, Math.PI / 2, 2), lend(pupil, 'ward'));
    this.foes = [0, north].map((side) => this.foe('husk', offset(stake, side, 9), unbreakable));
    for (const m of this.foes) this.set(m);
    this.lay(post);
    this.hint = 'Dấu đã đặt · Đứng trong 6 m, phóng hai lượt vào hai kẻ';
  }
  override marks() {
    return [{ ...stake, label: 'Cọc · ' + this.held + '/2', done: this.held > 1 }];
  }
  judge(events: Effect[]) {
    const { z, p } = this;
    // The lesson is where to stand. The thirty seconds are taught by the first one.
    p.artState.ward!.until = z.t + 30 * HZ;
    if (events.some((e) => e.type === 'cast'))
      this.aimed = { parted: this.parted, inside: near(p, p.artState.ward!, 6) };
    if (!this.aimed || this.busy) return false;
    const { parted, inside } = this.aimed;
    this.aimed = undefined;
    if (inside && parted) {
      if (++this.held > 1) return true;
      this.hint = 'Đã giữ một lượt · Chờ kiếm hồi rồi phóng lượt nữa';
    } else
      this.tell(
        inside
          ? 'Chỉ còn một kẻ trong tầm · Chờ kẻ kia tới'
          : 'Xa cọc quá 6 m, kiếm dồn về một kẻ · Lùi lại gần cọc',
      );
    return false;
  }
}

/** East to west through the last stand of bamboo, on the road between the camps. */
export const setOut = pt(camps[bruteCamp].x + 7, camps[bruteCamp].z - 0.5),
  yonder = pt(camps[bruteCamp].x - 16, setOut.z);
/** The shared lesson. Somebody carries a lantern past a brute and two husks, stops when they stand in his way and can
 * fall like anybody else. Which set the pupil wears decides how the road is opened, not whether it can be. */
export class Lantern extends Post {
  title = 'Đưa đèn qua trúc';
  readonly bearer: Fighter;
  override walk: Walk = { ticks: 0, hits: 0, home: false };
  constructor(pupil: Pupil, start: number, art: Art | 'none', hero = lend(pupil, art)) {
    super(pupil, start, art, art === 'ward' ? 1 : undefined, camps[bruteCamp], offset(setOut, -1.2, 2), hero);
    const { z, p } = this,
      c = camps[bruteCamp];
    p.auto = pupil.auto;
    this.bearer = z.join('lantern', freshHero('Người đưa đèn'), setOut);
    Object.assign(this.bearer, { auto: false, face: toward(setOut, yonder) });
    // West of the post, so there is a moment to choose the ground before they come. Twice as hardy as in the open, or
    // they would be gone before the first answer to a blow has opened anything.
    this.foes = [
      this.foe('brute', pt(c.x - 9, c.z), 440),
      this.foe('husk', pt(c.x - 8.5, c.z - 3), 132),
      this.foe('husk', pt(c.x - 8.5, c.z + 3), 132),
    ];
    this.hint = 'Mở đường cho đèn sang bờ bên kia';
  }
  /** He carries the lantern himself. */
  override accompany() {
    this.bearer.name = 'Người lái đò';
  }
  override marks() {
    return [{ ...yonder, label: 'Bờ bên kia', done: this.walk.home }];
  }
  override view() {
    const v = super.view();
    v.scene!.bearer = this.bearer.id;
    return v;
  }
  override acts(): [string, string][] {
    const { p, z } = this;
    const can = equippedArt(p.hero)?.art === 'ward' && !this.ward && p.combat <= z.t && near(p, camps[bruteCamp], 6);
    return can ? [['ward', 'Đặt Trấn Lộ']] : [];
  }
  override act(id: string) {
    if (id !== 'ward') return super.act(id);
    requireRule(this.p.combat <= this.z.t, 'Hãy thoát giao tranh trước');
    this.lay('camp' + bruteCamp);
  }
  /** He goes on as long as nobody stands before him or right beside him. */
  private carry() {
    const { z, bearer: b, foes } = this,
      way = toward(b, yonder);
    const blocked = foes.some(
      (m) => m.hp > 0 && (near(m, b, 2.4) || (near(m, b, 4.5) && Math.cos(toward(b, m) - way) > 0.5)),
    );
    b.input = blocked ? neutral() : { x: Math.sin(way) * 0.4, z: Math.cos(way) * 0.4, keys: 0 };
    b.lastInput = b.lastActive = z.t;
  }
  override advance() {
    const { p, walk } = this,
      { hp } = p;
    this.carry();
    const done = super.advance();
    if (p.hp < hp) walk.hits++;
    this.rise();
    return done;
  }
  judge() {
    const { z, p, bearer: b, walk } = this;
    walk.ticks = z.t - this.start;
    walk.home = near(b, yonder, 1);
    if (walk.home) return true;
    const lost = !b.hp
      ? 'Đèn tắt · Đón đòn thay người đưa đèn'
      : !p.hp
        ? 'Bạn gục trước · Đỡ hoặc lướt, đèn sẽ đợi'
        : '';
    if (lost || z.t >= this.end - 1) {
      this.tell(lost || 'Hết dầu đèn · Dọn đường sớm hơn');
      this.finish(false);
    }
    return false;
  }
}
const lessons: Record<Art, ((pupil: Pupil, start: number) => Scene)[]> = {
  body: [(p, t) => new Stand(p, t), (p, t) => new Steer(p, t), (p, t) => new Lead(p, t)],
  breath: [
    (p, t) => new Slip(p, t),
    (p, t) => new Chase(p, t),
    (p, t) => new Paths(p, t, false),
    (p, t) => new Paths(p, t, true),
    (p, t) => new Bond(p, t),
  ],
  ward: [(p, t) => new Early(p, t), (p, t) => new Lantern(p, t, 'ward'), (p, t) => new Hold(p, t)],
};
/** What can be opened, and for whom if that is not said by the art and the step alone. */
export type Entry = {
  art: Art | 'none';
  step?: number;
  why?: (h: Hero) => Saying | undefined;
  open(pupil: Pupil, start: number): Scene;
};
/** 'art:<art>:<step>' for a lesson and 'lantern:<art or none>' for the walk with one of the sets. */
export function sceneFor(choice: string): Entry | undefined {
  const walk = /^lantern:(body|breath|ward|none)$/.exec(choice),
    lesson = /^art:(body|breath|ward):([0-4])$/.exec(choice);
  if (walk) {
    const art = walk[1] as Art | 'none';
    return { art, open: (p, t) => new Lantern(p, t, art) };
  }
  if (!lesson) return;
  const art = lesson[1] as Art,
    step = Number(lesson[2]),
    open = lessons[art][step];
  requireRule(open, 'Chọn bài luyện');
  return { art, step, open };
}
