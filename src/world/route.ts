import { PLAYER } from '../game/config';
import { current, recipes, type Hero, type Recipe } from './build';
import { enabled } from './journey';
import { agenda } from './agenda';
import { focusTask } from './merits';
import { storyPin } from './story';
import { profile, xpText } from './progression';
import { wardenLimit, type Frame } from './protocol';
import { bellRoad, camps, distance, lakePlaces, marks, places, type Point } from './shore';
import { voiceOf } from './voice';

export type Destination = [id: string, instruction: string];
export function wardenStatus(w: Frame['warden']) {
  if (!w) return 'Có thể gọi';
  if ('wait' in w) return 'Hồi sau ' + w.wait + ' giây';
  if (!w.joined && w.count >= wardenLimit) return 'Đã đủ người';
  return w.count + '/' + wardenLimit + ' đang đánh';
}

export function nextRecipe(hero: Hero): Recipe | undefined {
  const owns = (item: Recipe) => hero.owned.includes(item);
  const mist = current(hero).weapon === 'mist';
  if (!owns('link')) return 'link';
  if (!owns('sun') && !owns('mist')) return 'sun';
  if (!owns('coal') && !owns('pearl')) return mist ? 'pearl' : 'coal';
  return (['anchor', 'form', 'ink'] as const).find((r) => !owns(r));
}

const unit = (h: Hero) => (h.journey?.active ? ' tu vi' : ' XP');
export function progressHint(h: Hero) {
  if (!h.rootKnown) return h.xp < 40 ? 'Nhập môn · ' + h.xp + '/40' + unit(h) : 'Chọn nhánh tại bia hoặc lò rèn';
  const r = nextRecipe(h);
  if (!r) {
    const rank = profile(h);
    if (!rank) return 'Đã mở đủ các bậc tu luyện';
    if (rank.waiting) return 'Đủ tu vi · ' + rank.door.name;
    return 'Còn ' + xpText(rank.remaining) + ' tu vi tới ' + voiceOf(h)(rank.next);
  }
  const [xp, ash, label] = recipes[r];
  const name = r === 'sun' ? 'Vũ khí' : r === 'pearl' || r === 'coal' ? 'Bùa hộ thân' : label;
  const remaining = [xp > h.xp ? xp - h.xp + unit(h) : '', ash > h.ash ? ash - h.ash + ' tro' : ''].filter(Boolean);
  return name + ' · ' + (remaining.length ? 'Còn ' + remaining.join(' và ') : 'Đã đủ nguyên liệu');
}

/** A confirmed monster camp is a better destination than the nearest empty one. */
export function hunt(f: Pick<Frame, 'camps' | 'campWait' | 'areaPreview'>, self: Point) {
  let near = Infinity;
  let id = '';
  for (const i of f.camps) {
    if (!camps[i]) continue;
    const d = distance(self, camps[i]);
    if (d < near) {
      near = d;
      id = 'camp' + i;
    }
  }
  // Only consider expected returns on long walks. A live target wins within
  // one second of the estimate. Do not point a player back onto a spawn.
  if (f.areaPreview && f.campWait && near > PLAYER.speed * 15) {
    for (const [i, wait] of f.campWait.entries()) {
      if (!wait || !camps[i]) continue;
      const d = distance(self, camps[i]);
      // On a completely empty trail, a longer return is useful only if the
      // walk itself covers the wait. Never divert from a live camp for it.
      if (wait > 8 && (f.camps.length || wait * PLAYER.speed > d)) continue;
      const cost = Math.max(d, wait * PLAYER.speed) + PLAYER.speed;
      if (d > 4.5 && cost < near) {
        near = cost;
        id = 'camp' + i;
      }
    }
  }
  return id;
}

export function campStatus(f: Frame, index: number) {
  const wait = f.campWait?.[index];
  if (f.camps.includes(index)) return 'Còn quái';
  return wait ? 'Hồi sau khoảng ' + wait + ' giây' : 'Đang hồi';
}
/** The first thing on the plan that has a place to go to. */
function onPlan(h: Hero, now: number) {
  const step = profile(h) && agenda(h, now).find((s) => s.pin);
  if (step?.pin)
    return {
      pin: step.pin,
      area: step.area,
      text: ['story', 'side', 'work'].includes(step.kind) ? step.detail : step.title,
    };
}
/** Where the road leads from the lake once its bell has rung. The next step can be on this side of the water. */
function onward(h: Hero, now: number): Destination {
  if (!h.quests.includes('warden')) return ['ferry', 'Về bến gọi Thạch Vệ'];
  const focus = focusTask(h);
  if (focus) return ['ferry', 'Về bến · ' + focus[1]];
  const step = !profile(h)?.waiting && nextRecipe(h) ? undefined : onPlan(h, now);
  if (!step) return ['ferry', 'Về bến săn tiếp'];
  return step.area === 'lake' ? [step.pin, step.text] : ['ferry', 'Về bến · ' + step.text];
}
/** `now` is the time of the server, by which the plan counts its days and tickets. */
export function quest(h: Hero, f: Frame, self: Point, now = Date.now()): Destination {
  const has = (q: string) => h.quests.includes(q);
  const pin = enabled(h, 'story') ? storyPin(h) : undefined;
  if (pin && !f.combat) {
    if (pin.area === f.area) return [pin.id, pin.text];
    if (h.quests.includes('ferry')) return ['ferry', pin.area === 'lake' ? 'Qua hồ · ' + pin.text : 'Về bến · ' + pin.text];
  }
  if (f.area === 'lake') {
    const north = self.z < -15,
      next = has('lake') ? onward(h, now) : undefined;
    if (next && next[0] !== 'ferry') return next;
    if (north && bellRoad(f.area, self, h.quests)) return ['shrine', 'Dùng lối tắt về Bến tuyết'];
    if (!!next !== north) return next ?? ['shrine', 'Gióng chuông ở Miếu cổ'];
    if (f.winter && !f.iceOpen) return ['ice', 'Dụ cú nện vào vòng băng'];
    return f.winter
      ? ['ice', north ? 'Trở lại qua khe băng' : 'Qua khe băng phía tây']
      : ['crossing', north ? 'Trở lại qua cầu đá' : 'Qua cầu đá phía đông'];
  }
  if (distance(self, places.gate) < 22 && f.gate.phase !== 'rest') {
    if (f.gate.phase === 'fight') {
      if (f.gate.creditLeft !== undefined && f.gate.creditLeft <= 10)
        return ['gate', f.gate.creditLeft ? 'Góp công tiếp · còn ' + f.gate.creditLeft + ' giây' : 'Đánh tiếp để giữ công'];
      if (f.gate.open) return ['gate', 'Đánh vào cửa đang mở'];
      return ['gate', current(h).pair.includes('crush') ? 'Phóng Phá Sơn để phá khóa' : 'Chờ mở cửa rồi đánh ba lần'];
    }
    return ['gate', 'Tập hợp · né dải sáng'];
  }
  if (h.xp < 40 && !has('shrine'))
    return ['shrine', distance(self, places.shrine) < 8 ? 'Thắp bia để hồi sinh tại đây' : 'Đến bia · hạ quái dọc đường'];
  const focus = f.combat ? undefined : focusTask(h);
  if (focus) return [focus[0] || hunt(f, self) || 'gate', focus[1]];
  const rank = profile(h);
  if (rank?.waiting && !f.combat) {
    const gate = rank.door;
    return h.journey!.book.trials[gate.id].steps.length === gate.hints.length
      ? ['shrine', 'Về bia · Phá cảnh']
      : ['dummy', 'Tập ' + gate.name + ' ở bến'];
  }
  const nearby = hunt(f, self);
  const returning = f.areaPreview && nearby && f.campWait?.[Number(nearby.slice(4))];
  const farm: Destination = nearby
    ? [
        nearby,
        returning ? 'Bãi sắp hồi · khoảng ' + returning + ' giây' : h.xp < 40
          ? 'Hạ quái · ' + h.xp + '/40' + unit(h)
          : 'Tích ' + Math.min(h.ash, 36) + '/36 tro · ' + Math.min(h.xp, 180) + '/180' + unit(h),
      ]
    : f.gate.phase !== 'rest'
      ? ['gate', 'Các bãi đang hồi · đến cổng']
      : ['dummy', 'Chờ quái hồi · luyện đỡ đòn'];
  if (h.xp < 40) return farm;
  if (!h.rootKnown)
    return distance(self, places.forge) < distance(self, places.shrine)
      ? ['forge', 'Chọn nhánh tại lò rèn']
      : ['shrine', 'Chọn nhánh tại bia đá'];
  if (!h.owned.includes('link')) return h.xp < 180 || h.ash < 36 ? farm : ['forge', 'Rèn ô kỹ năng thứ hai'];
  if (!has('bridge')) return ['bridge', 'Mở đường tắt về bến'];
  if (!has('bamboo')) return ['grove', 'Nhặt đèn trong Trúc Lâm'];
  if (!has('gate')) {
    const east = h.quests.filter((q) => q.startsWith('watch-east')).length;
    const north = h.quests.filter((q) => q.startsWith('watch-north')).length;
    const candidates = [...(east < 4 ? [6] : []), ...(north < 4 ? [7] : [])];
    const active = hunt({ camps: candidates.filter((i) => f.camps.includes(i)) }, self);
    if (f.gate.phase === 'rest' || east + north > 0)
      return [active || 'camp' + candidates[0], 'Giữ hai đèn · ' + (east + north) + '/8 quái'];
    return ['gate', 'Phá cổng hoặc giữ hai đèn'];
  }
  if (!has('ferry')) return ['ferry', 'Cắt đèn trên Vong Thuyền'];
  if (!has('lake')) return ['ferry', 'Theo thuyền tới Băng Hồ'];
  const rest = f.warden && 'wait' in f.warden;
  if (!has('warden')) {
    if (rest) return [nearby || 'boss', 'Thạch Vệ · ' + wardenStatus(f.warden)];
    return ['boss', f.warden ? 'Thạch Vệ · ' + wardenStatus(f.warden) : 'Gọi Thạch Vệ bên bờ tây'];
  }
  const recipe = nextRecipe(h);
  if (recipe) {
    const [xp, ash, name] = recipes[recipe];
    if (h.xp >= xp && h.ash >= ash) return ['forge', recipe === 'sun' ? 'Chọn vũ khí tại lò rèn' : 'Rèn ' + name];
    return [nearby || (f.gate.phase === 'rest' && !rest ? 'boss' : 'gate'), progressHint(h)];
  }
  // Once every recipe is known the road is the player's own. Point at the first thing that can be done now.
  const step = f.combat ? undefined : onPlan(h, now);
  if (step) return step.area === 'lake' ? ['ferry', 'Qua hồ · ' + step.text] : [step.pin, step.text];
  const train = current(h).pair.some(
    (k) => (h.mastery[k] >= 48 && !has('test-' + k)) || (h.mastery[k] >= 960 && !has('master-' + k)),
  );
  return train
    ? ['dummy', 'Thử kiếm tại hình nhân']
    : rank
      ? [nearby || (f.gate.phase === 'rest' && !rest ? 'boss' : 'gate'), progressHint(h)]
      : f.gate.phase === 'rest' && !rest
        ? ['boss', 'Săn vân kiếm bên bờ tây']
        : ['gate', 'Phá cổng để lấy vân kiếm'];
}

/** Manual pins across the lake must also lead through the open pass. */
export function direction(f: Frame, id: string, self: Point) {
  const target = marks(f.area)[id];
  if (f.area !== 'lake' || !target) return target;
  const pass = f.winter ? lakePlaces.ice : lakePlaces.crossing;
  if (target !== pass && target.z < -15 === self.z < -15) return target;
  if (!f.iceOpen) return pass;
  return { ...pass, z: self.z < -15 ? -8 : -22 };
}
