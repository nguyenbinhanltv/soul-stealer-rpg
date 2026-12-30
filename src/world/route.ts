import { PLAYER } from '../game/config';
import { current, recipes, type Hero, type Recipe } from './build';
import { enabled } from './journey';
import { agenda } from './agenda';
import { focusTask } from './merits';
import { storyPin } from './story';
import { nextStage, profile } from './progression';
import { wardenLimit, type Frame } from './protocol';
import { bellRoad, camps, distance, lakePlaces, marks, places, type Point } from './shore';
import { listed, say, thing, type Said, type Saying } from './say';

export type Destination = [id: string, instruction: Said];
export function wardenStatus(w: Frame['warden']): Saying {
  if (!w) return say('plan.wardenReady');
  if ('wait' in w) return say('plan.wardenRests', { wait: w.wait });
  if (!w.joined && w.count >= wardenLimit) return say('plan.wardenFull');
  return say('plan.wardenFights', { count: w.count, limit: wardenLimit });
}
const warden = (w: Frame['warden']) => [thing('warden'), wardenStatus(w)];

export function nextRecipe(hero: Hero): Recipe | undefined {
  const owns = (item: Recipe) => hero.owned.includes(item);
  const mist = current(hero).weapon === 'mist';
  if (!owns('link')) return 'link';
  if (!owns('sun') && !owns('mist')) return 'sun';
  if (!owns('coal') && !owns('pearl')) return mist ? 'pearl' : 'coal';
  return (['anchor', 'form', 'ink'] as const).find((r) => !owns(r));
}
/** Where the book opens: at what the hint above it tells of. The branch and the slots stand on one page, the gear and the ink
 * on one each. */
export function leaf(h: Hero) {
  const next = nextRecipe(h);
  if (!h.rootKnown || next === 'link' || next === 'anchor' || next === 'form') return 'skills';
  return next === 'ink' ? 'ink' : 'gear';
}

/** What is gathered: whoever cultivates has cultivation, everybody else experience. */
const unit = (h: Hero) => (h.journey?.active ? say('plan.cultivation') : say('plan.experience'));
export function progressHint(h: Hero): Said {
  if (!h.rootKnown)
    return h.xp < 40
      ? say('plan.beginner', { xp: h.xp, unit: unit(h) })
      : say('plan.chooseBranch');
  const r = nextRecipe(h);
  if (!r) {
    const rank = profile(h);
    if (!rank) return say('plan.allOpen');
    if (rank.waiting) return [say('plan.meterFull'), thing(rank.door.id)];
    return say('plan.untilNext', { xp: rank.remaining, next: nextStage(rank) });
  }
  const [needed, price] = recipes[r],
    xp = String(needed - h.xp),
    ash = price - h.ash,
    what =
      r === 'sun'
        ? say('plan.weapon')
        : r === 'pearl' || r === 'coal'
          ? say('plan.charm')
          : thing(r);
  if (needed <= h.xp) return [what, ash > 0 ? say('plan.lacksAsh', { ash }) : say('plan.goodsDone')];
  return [
    what,
    ash > 0
      ? say('plan.lacksUnitAsh', { xp, unit: unit(h), ash })
      : say('plan.lacksUnit', { xp, unit: unit(h) }),
  ];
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

export function campStatus(f: Frame, index: number): Saying {
  const wait = f.campWait?.[index];
  if (f.camps.includes(index)) return say('plan.campAwake');
  return wait ? say('plan.campBack', { wait }) : say('plan.campRests');
}
/** The first thing on the plan that has a place to go to. */
function onPlan(h: Hero, now: number) {
  const step = profile(h) && agenda(h, now).find((s) => s.pin);
  if (step?.pin)
    return {
      pin: step.pin,
      area: step.area,
      said: ['story', 'side', 'work'].includes(step.kind) ? step.detail : step.title,
    };
}
const homeFor = (what: Said): Destination => ['ferry', [say('things.callBack'), ...listed(what)]];
const overFor = (what: Said): Destination => ['ferry', [say('plan.overLake'), ...listed(what)]];
/** Where the road leads from the lake once its bell has rung. The next step can be on this side of the water. */
function onward(h: Hero, now: number): Destination {
  if (!h.quests.includes('warden')) return ['ferry', say('plan.homeForWarden')];
  const focus = focusTask(h);
  if (focus) return homeFor(focus[1]);
  const step = !profile(h)?.waiting && nextRecipe(h) ? undefined : onPlan(h, now);
  if (!step) return ['ferry', say('plan.homeForHunt')];
  return step.area === 'lake' ? [step.pin, step.said] : homeFor(step.said);
}
/** `now` is the time of the server, by which the plan counts its days and tickets. */
export function quest(h: Hero, f: Frame, self: Point, now = Date.now()): Destination {
  const has = (q: string) => h.quests.includes(q);
  const pin = enabled(h, 'story') ? storyPin(h) : undefined;
  if (pin && !f.combat) {
    if (pin.area === f.area) return [pin.id, pin.said];
    if (h.quests.includes('ferry')) return pin.area === 'lake' ? overFor(pin.said) : homeFor(pin.said);
  }
  if (f.area === 'lake') {
    const north = self.z < -15,
      next = has('lake') ? onward(h, now) : undefined;
    if (next && next[0] !== 'ferry') return next;
    if (north && bellRoad(f.area, self, h.quests)) return ['shrine', say('plan.shortcutHome')];
    if (!!next !== north) return next ?? ['shrine', say('plan.ringAtShrine')];
    if (f.winter && !f.iceOpen) return ['ice', say('plan.breakIce')];
    return f.winter
      ? ['ice', north ? say('plan.iceBack') : say('plan.iceOver')]
      : ['crossing', north ? say('plan.bridgeBack') : say('plan.bridgeOver')];
  }
  if (distance(self, places.gate) < 22 && f.gate.phase !== 'rest') {
    if (f.gate.phase === 'fight') {
      if (f.gate.creditLeft !== undefined && f.gate.creditLeft <= 10)
        return [
          'gate',
          f.gate.creditLeft
            ? say('plan.shareLeft', { left: f.gate.creditLeft })
            : say('plan.shareAgain'),
        ];
      if (f.gate.open) return ['gate', say('plan.doorOpen')];
      return ['gate', current(h).pair.includes('crush') ? say('craft.breakLock') : say('plan.waitDoor')];
    }
    return ['gate', say('plan.gatherAtGate')];
  }
  if (h.xp < 40 && !has('shrine'))
    return ['shrine', 
      distance(self, places.shrine) < 8
        ? say('plan.tabletHere')
        : say('plan.toTablet')];
  const focus = f.combat ? undefined : focusTask(h);
  if (focus) return [focus[0] || hunt(f, self) || 'gate', focus[1]];
  const rank = profile(h);
  if (rank?.waiting && !f.combat) {
    const gate = rank.door;
    return h.journey!.book.trials[gate.id].steps.length === gate.hints.length
      ? ['shrine', [say('plan.toStone'), say('glossary.breakthrough')]]
      : ['dummy', say('plan.doorAtDock', { door: thing(gate.id) })];
  }
  const nearby = hunt(f, self);
  const returning = f.areaPreview && nearby && f.campWait?.[Number(nearby.slice(4))];
  const farm: Destination = nearby
    ? [
        nearby,
        returning
          ? say('plan.campSoon', { wait: returning })
          : h.xp < 40
            ? say('plan.firstKills', { xp: h.xp, unit: unit(h) })
            : say('plan.firstGoods', { ash: Math.min(h.ash, 36), xp: Math.min(h.xp, 180), unit: unit(h) }),
      ]
    : f.gate.phase !== 'rest'
      ? ['gate', say('plan.campsRest')]
      : ['dummy', say('plan.allRest')];
  if (h.xp < 40) return farm;
  if (!h.rootKnown)
    return distance(self, places.forge) < distance(self, places.shrine)
      ? ['forge', say('plan.branchAtForge')]
      : ['shrine', say('plan.branchAtStone')];
  if (!h.owned.includes('link')) return h.xp < 180 || h.ash < 36 ? farm : ['forge', say('plan.secondSlot')];
  if (!has('bridge')) return ['bridge', say('plan.openShortcut')];
  if (!has('bamboo')) return ['grove', say('plan.lampInGrove')];
  if (!has('gate')) {
    const east = h.quests.filter((q) => q.startsWith('watch-east')).length;
    const north = h.quests.filter((q) => q.startsWith('watch-north')).length;
    const candidates = [...(east < 4 ? [6] : []), ...(north < 4 ? [7] : [])];
    const active = hunt({ camps: candidates.filter((i) => f.camps.includes(i)) }, self);
    if (f.gate.phase === 'rest' || east + north > 0)
      return [active || 'camp' + candidates[0], say('plan.holdLamps', { done: east + north })];
    return ['gate', say('plan.gateOrLamps')];
  }
  if (!has('ferry')) return ['ferry', say('plan.lampOnBoat')];
  if (!has('lake')) return ['ferry', say('plan.toLake')];
  const rest = f.warden && 'wait' in f.warden;
  if (!has('warden')) {
    if (rest) return [nearby || 'boss', warden(f.warden)];
    return ['boss', f.warden ? warden(f.warden) : say('plan.wardenWest')];
  }
  const recipe = nextRecipe(h);
  if (recipe) {
    const [xp, ash] = recipes[recipe];
    if (h.xp >= xp && h.ash >= ash)
      return ['forge', recipe === 'sun' ? say('plan.weaponAtForge') : say('plan.forge', { what: thing(recipe) })];
    return [nearby || (f.gate.phase === 'rest' && !rest ? 'boss' : 'gate'), progressHint(h)];
  }
  // Once every recipe is known the road is the player's own. Point at the first thing that can be done now.
  const step = f.combat ? undefined : onPlan(h, now);
  if (step) return step.area === 'lake' ? overFor(step.said) : [step.pin, step.said];
  const train = current(h).pair.some(
    (k) => (h.mastery[k] >= 48 && !has('test-' + k)) || (h.mastery[k] >= 960 && !has('master-' + k)),
  );
  return train
    ? ['dummy', say('craft.tryAtDummy')]
    : rank
      ? [nearby || (f.gate.phase === 'rest' && !rest ? 'boss' : 'gate'), progressHint(h)]
      : f.gate.phase === 'rest' && !rest
        ? ['boss', say('craft.patternWest')]
        : ['gate', say('craft.patternGate')];
}

/** Manual pins across the lake must also lead through the open pass. */
/** The place he comes to first: the pass, as long as it lies between him and where he wants to go. */
export function firstOnWay(f: Frame, id: string, self: Point) {
  const target = marks(f.area)[id];
  if (f.area !== 'lake' || !target) return id;
  return target.z < -15 === self.z < -15 ? id : f.winter ? 'ice' : 'crossing';
}
export function direction(f: Frame, id: string, self: Point) {
  const target = marks(f.area)[firstOnWay(f, id, self)],
    pass = f.winter ? lakePlaces.ice : lakePlaces.crossing;
  if (target !== pass || !f.iceOpen) return target;
  return { ...pass, z: self.z < -15 ? -8 : -22 };
}
