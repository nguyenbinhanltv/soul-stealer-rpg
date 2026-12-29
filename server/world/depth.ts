import {
  awaited,
  barred,
  befriended,
  bySaid,
  closed,
  drills,
  ferryman,
  placeWard,
  wardActions,
  type Art,
  type Help,
} from '../../src/world/arts';
import { freshHero, type Hero } from '../../src/world/build';
import { moves } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { HZ, neutral, type Effect } from '../../src/world/protocol';
import { bruteCamp, camps, offset, places, pt, toward } from '../../src/world/shore';
import { requireRule } from '../../src/world/rules';
import { say, textOf } from '../../src/world/say';
import { threatened } from '../../src/world/telegraph';
import type { Mob } from '../../src/world/zone';
import {
  Duel,
  lend,
  meadow,
  misread,
  near,
  north,
  Post,
  Scene,
  sceneFor,
  setOut,
  unbreakable,
  undodged,
  yonder,
  type Answer,
  type Entry,
  type Pupil,
} from './scenes';

/** The bamboo bridge, a way to walk up and down and no room to go around anybody. */
const span = pt(places.bridge.x, places.bridge.z),
  half = 1.7,
  ends = { north, south: 0 };
const bridge = { from: offset(span, ends.south, 20), to: offset(span, ends.north, 20), half };
/** The loan with its art turned to the reversed rule. */
function turned(pupil: Pupil, art: Art) {
  const h = lend(pupil, art),
    b = h.journey!.arts!;
  b.alternate.push(art);
  b.kits[0].alternate = true;
  // The full circle of the last breakthrough would reach everybody, wherever one stands.
  h.owned = h.owned.filter((r) => r !== 'form');
  return h;
}
const slow = 'Quá bốn giây · ';

/** The sweep keeps the direction of the guard, so both have to stand on the same side before the blow falls. */
class Fixed extends Duel {
  title = 'Cầu hẹp · Tá Lực';
  override lane = bridge;
  override gain = { reverse: true as const };
  private open = 0;
  private readonly other: Mob;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'body', undefined, span, span, offset(span, north, 6), turned(pupil, 'body'));
    this.other = this.root(this.foe('husk', offset(span, 0, 2.2), unbreakable));
    this.hint = 'Nhát ba không xoay được · Chốt hướng để nó trúng cả hai kẻ';
  }
  override marks() {
    return [{ ...this.other.home, label: 'Kẻ đứng yên', done: false }];
  }
  struck(answer: Answer) {
    if (answer === 'guard') {
      this.brute.next = this.z.t + 5 * HZ;
      this.open = this.p.artState.turn;
      this.p.comboUntil = 0;
    } else this.tell(misread[answer === 'dodge' ? 'slip' : answer]);
    return false;
  }
  override judge(events: Effect[]) {
    super.judge(events);
    const { z, p, brute, other } = this;
    if (events.some((e) => e.type === 'swing') && p.artState.cut === 'fixed') {
      this.open = 0;
      const [far, close] = [brute, other].map((m) => z.hits.get(m)?.some((h) => !h.family));
      if (far && close) return true;
      this.tell(
        // The one who struck stands off a little farther than a fist reaches.
        close
          ? 'Nhát ba chưa tới kẻ ra đòn · Bước sát thêm rồi chém'
          : 'Nhát ba chỉ trúng một kẻ · Lùi qua kẻ đứng yên rồi mới đỡ',
      );
    } else if (this.open && z.t > this.open) {
      this.open = 0;
      this.tell(slow + 'Đỡ lại rồi chém liền ba nhát');
    }
    return false;
  }
}
/** The first sword stays with whoever is close, the second goes for the one who struck. It takes two of them. */
class Either extends Duel {
  title = 'Cầu hẹp · Truy Ảnh';
  override lane = bridge;
  override gain = { reverse: true as const };
  private open = 0;
  private sent = false;
  private readonly other: Mob;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'breath', undefined, span, span, offset(span, north, 6), turned(pupil, 'breath'));
    this.other = this.root(this.foe('husk', offset(span, 0, 2.5), unbreakable));
    this.hint = 'Né dọc cầu rồi phóng · Giữ cả kẻ gần lẫn kẻ vừa ra đòn';
  }
  override marks() {
    return [{ ...this.other.home, label: 'Kẻ đứng gần', done: false }];
  }
  struck(answer: Answer) {
    if (answer === 'dodge') {
      this.open = this.p.artState.chase;
      this.p.cast = this.z.t;
      this.brute.next = this.z.t + 5 * HZ;
    } else this.tell(undodged[answer]);
    return false;
  }
  override judge(events: Effect[]) {
    super.judge(events);
    const { z, p, brute, other } = this;
    if (events.some((e) => e.type === 'cast')) {
      // The sword for somebody within arm's reach has landed by the end of the same tick.
      const meant = (m: Mob) => z.flying.some((b) => b.target === m.id) || !!z.hits.get(m)?.some((h) => h.family);
      this.sent = this.open > 0 && meant(brute) && meant(other);
      if (!this.sent)
        this.tell(
          this.open
            ? 'Kẻ ra đòn đang ở gần nhất, kiếm không chia · Lùi về phía kẻ kia rồi phóng'
            : 'Chưa né đã phóng · Né đúng trước rồi phóng',
        );
      this.open = 0;
      p.cast = Math.min(p.cast, z.t + HZ);
    } else if (this.open && z.t > this.open) {
      this.open = 0;
      this.tell(slow + 'Né lại rồi phóng ngay');
    }
    return this.sent && !z.flying.length;
  }
}
/** They wait at one end, too far for the swords from the post. Only the ward at that end reaches them. */
class Ends extends Post {
  title = 'Cầu hẹp · Trấn Lộ';
  override lane = bridge;
  override gain = { reverse: true as const };
  private side: 'north' | 'south';
  private aimed?: { parted: boolean };
  private anew = 0;
  private readonly far = moves[this.p.calling].cast;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'ward', undefined, span, span, turned(pupil, 'ward'));
    this.side = start % 2 ? 'north' : 'south';
    this.arrange();
  }
  private arrange() {
    const { z, p } = this;
    for (const m of this.foes) z.mobs.delete(m.id);
    this.side = this.side === 'north' ? 'south' : 'north';
    this.foes = [-0.9, 0.9].map((x) => this.root(this.foe('husk', pt(span.x + x, this.goal.z), unbreakable)));
    this.anew = 0;
    this.back();
    Object.assign(p, { combat: 0, cast: z.t });
    p.artState.ward = undefined;
    // They stand outside the picture, so the words have to say which end it is.
    this.hint = 'Hai kẻ giữ ' + this.name.toLowerCase() + ' · Đặt dấu về đầu ấy rồi mới tiến lên';
  }
  private get name() {
    return this.side === 'north' ? 'Đầu bắc' : 'Đầu nam';
  }
  private get goal() {
    return offset(span, ends[this.side], this.far + 3);
  }
  override marks() {
    return [{ ...this.goal, label: this.name, done: false }];
  }
  override acts(): [string, string][] {
    if (this.ward || !near(this.p, span, 6)) return [];
    return wardActions(this.p.hero, 'bridge').map(([id, name]) => [id.split(':')[2], name]);
  }
  override act(id: string) {
    const { p, z } = this;
    p.artState.ward = placeWard(p.hero, { area: 'shore', x: p.x, z: p.z }, 'bridge', z.t, HZ, id);
    this.hint = 'Dấu đã đặt, không đổi được nữa · Đứng trong 6 m rồi phóng';
  }
  private miss(text: string) {
    this.tell(text);
    this.anew = this.z.t + 3 * HZ;
  }
  judge(events: Effect[]) {
    const { z, p, foes, ward } = this;
    if (this.anew) {
      if (z.t >= this.anew) this.arrange();
      return false;
    }
    const inside = !!ward && near(p, ward, 6);
    if (events.some((e) => e.type === 'cast')) {
      if (inside) this.aimed = { parted: this.parted };
      else
        this.miss(
          ward ? 'Ra khỏi 6 m quanh dấu, kiếm không chia · Chọn lại đầu cầu' : 'Chưa có dấu · Đặt dấu trước rồi phóng',
        );
    } else if (ward && !inside && foes.some((m) => near(p, m, this.far)))
      this.miss('Dấu ở đầu kia, đứng đây không còn hiệu lực · Chọn lại đầu cầu');
    if (!this.aimed || this.busy) return false;
    const { parted } = this.aimed;
    this.aimed = undefined;
    if (parted) return true;
    this.miss('Chỉ một kẻ trong tầm · Tiến thêm rồi phóng');
    return false;
  }
}

const out = offset(meadow, 0, 8);
/** A blow is meant for the ferryman. The pupil takes it for him or opens his way before it falls. */
export class Aid extends Scene {
  title = 'Minh Tâm';
  override shields = false;
  private readonly man: Fighter;
  private foes: Mob[] = [];
  private brute!: Mob;
  private due = 0;
  private anew = 0;
  constructor(
    pupil: Pupil,
    start: number,
    /** The way he asks for when he has come back. */
    private readonly only?: Help,
  ) {
    super(pupil, start, 'none', undefined, meadow, offset(meadow, Math.PI / 2, 2.5), lend(pupil, 'none'));
    this.friend = this.man = this.z.join('ferryman', freshHero('Người lái đò'), meadow);
    Object.assign(this.man, { auto: false, cool: Infinity });
    this.arrange();
  }
  private arrange() {
    const { z, man, only } = this,
      t = z.t;
    for (const m of this.foes) z.mobs.delete(m.id);
    this.brute = this.foe('brute', offset(meadow, north, 10), unbreakable);
    Object.assign(this.brute, { target: man.id, lock: Infinity, until: t + 2.5 * HZ });
    this.foes = [this.brute];
    // He leaves as soon as nobody stands behind him. When he asks to be shielded he does not mean to.
    if (only !== 'aid') this.foes.push(this.root(this.foe('husk', offset(meadow, 0, 2.2))));
    Object.assign(man, meadow, { hp: man.max, face: north, immune: t, until: t, input: neutral() });
    this.due = this.anew = 0;
    this.hint =
      only === 'aid'
        ? 'Lần này ông không chạy · Đứng cạnh ông mà đỡ'
        : only
          ? 'Lần này ông tự đi · Hạ kẻ chắn lối trước khi đòn rơi'
          : 'Đòn nhắm vào người lái đò · Đỡ thay ông, hoặc hạ kẻ chắn lối trước';
  }
  override marks() {
    return this.only === 'aid' ? [] : [{ ...out, label: 'Lối ra', done: false }];
  }
  override advance() {
    const { z, p, man, brute, foes } = this,
      way = toward(man, out),
      open = foes[1] && !foes[1].hp && !this.anew;
    man.input = open ? { x: Math.sin(way), z: Math.cos(way), keys: 0 } : neutral();
    man.lastInput = man.lastActive = z.t;
    // Whoever guards in front of him takes the whole blow.
    if (brute.warn === z.t + 1 && p.anim === 'guard' && threatened(brute, p, true)) man.immune = z.t + 2;
    return super.advance();
  }
  judge(events: Effect[]) {
    const { z, p, man, brute, only, due } = this;
    if (this.anew) {
      if (z.t >= this.anew) this.arrange();
      return false;
    }
    if (near(man, out, 1)) {
      this.gain = { ferry: 'lead' };
      return true;
    }
    this.due = brute.warn;
    if (!due || z.t < due || !threatened(brute, man, true)) return false;
    const answered = events.find((e) => e.type === 'parry' && e.x === p.x && e.z === p.z),
      shielded = answered?.amount !== undefined;
    if (shielded && only !== 'lead') {
      this.gain = { ferry: 'aid' };
      return true;
    }
    this.tell(
      shielded
        ? 'Đỡ được rồi, nhưng lần này ông muốn đi · Hạ kẻ chắn lối trước'
        : answered
          ? 'Tránh được một mình, ông thì không · Đứng lại mà đỡ thay ông'
          : only === 'aid'
            ? 'Người lái đò trúng đòn · Đứng trong đòn cùng ông rồi đỡ'
            : 'Người lái đò trúng đòn · Đứng cạnh ông mà đỡ, hoặc mở lối sớm hơn',
    );
    this.anew = z.t + 2 * HZ;
    return false;
  }
}

/** The road of the lantern without the lantern, and once more on a strip where nobody can step around anything. */
class Road extends Scene {
  title: string;
  private readonly foes: Mob[];
  constructor(pupil: Pupil, start: number, way: number) {
    super(pupil, start, 'none', undefined, camps[bruteCamp], setOut, lend(pupil, 'none'));
    this.title = way ? 'Lối hẹp' : 'Đường trúc';
    this.gain = { way };
    if (way) this.lane = { from: setOut, to: yonder, half };
    this.p.auto = pupil.auto;
    const c = camps[bruteCamp],
      side = way ? 1 : 3;
    this.foes = [
      this.foe('husk', pt(c.x - 7, setOut.z - side), 132),
      this.foe('brute', pt(c.x - 9, setOut.z), 440),
      this.foe('husk', pt(c.x - 11, setOut.z + side), 132),
    ];
    this.hint = way ? 'Hạ hết rồi sang bờ bên kia · Đừng bước khỏi hai vạch' : 'Hạ hết kẻ chắn lối rồi sang bờ bên kia';
  }
  override get road() {
    return true;
  }
  override advance() {
    // In the open a camp forgets whoever goes far from it and heals. Here they keep to whoever fights from afar.
    for (const m of this.foes) m.home = pt(m.x, m.z);
    const done = super.advance();
    this.rise();
    return done;
  }
  override marks() {
    return [{ ...yonder, label: 'Bờ bên kia', done: false }];
  }
  judge() {
    const { p, foes } = this;
    if (!p.hp) {
      this.tell('Gục giữa đường · Đỡ hoặc lướt rồi hãy đánh');
      this.finish(false);
      return false;
    }
    if (!near(p, yonder, 1.5)) return false;
    if (foes.every((m) => !m.hp)) return true;
    this.tell('Còn kẻ chắn lối · Hạ hết rồi hãy qua');
    return false;
  }
}

const reversed: Record<Art, (p: Pupil, t: number) => Scene> = {
  body: (p, t) => new Fixed(p, t),
  breath: (p, t) => new Either(p, t),
  ward: (p, t) => new Ends(p, t),
};
/** The scenes of the later realms: 'saved:<art>', 'reverse:<art>', 'ferry', 'way:<0 or 2>', and 'with:' in front of
 * a lesson to take the ferryman along. */
export function depthFor(choice: string, h: Hero): Entry | undefined {
  const b = h.journey?.arts,
    one = /^(saved|reverse):(body|breath|ward)$/.exec(choice),
    way = /^way:([02])$/.exec(choice),
    lesson = /^with:(.+)$/.exec(choice);
  if (one) {
    const [, kind, id] = one,
      art = id as Art;
    if (kind === 'reverse') return { art, why: (h) => barred(h, 'reverse', art), open: reversed[art] };
    const step = b?.situations[art];
    requireRule(step !== undefined && drills[art][step], 'Chọn một thế để lưu trước');
    return { ...sceneFor('art:' + art + ':' + step)!, why: (h) => barred(h, 'saved', art) };
  }
  const known = lesson && sceneFor(lesson[1]);
  if (known) {
    const { art, step, open } = known;
    return {
      ...{ art, step },
      why: (h) => closed(h, art, step) ?? (befriended(h) ? undefined : say('refusals.ferrymanBusy')),
      open(p, t) {
        const scene = open(p, t);
        scene.accompany();
        return scene;
      },
    };
  }
  if (way) return { art: 'none', why: (h) => barred(h, 'way'), open: (p, t) => new Road(p, t, Number(way[1])) };
  if (choice === 'ferry')
    return {
      art: 'none',
      why: (h) => barred(h, 'ferry'),
      open: (p, t) => Object.assign(new Aid(p, t, b && awaited(b)), { parting: textOf(bySaid(ferryman(b!))) }),
    };
}
