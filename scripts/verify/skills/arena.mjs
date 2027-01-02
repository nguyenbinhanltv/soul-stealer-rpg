/** A match in the arena in which both have all four skills, for world-arena-skills.mjs: the round itself and a page that looks
 * on, on a clock of their own, so every run is the same. Everything here also runs in a page. */
export const modules = {
  Spar: 'server/world/spar', Interest: 'server/world/interest', encodeFrame: 'src/world/wire', decodeFrame: 'src/world/wire', WorldLink: 'src/net/world',
  freshHero: 'src/world/build', features: 'src/world/journey', unlock: 'src/world/journey', numbers: 'src/world/bouts', withArts: 'src/world/bouts',
  key: 'src/world/protocol', slotKeys: 'src/world/protocol', HZ: 'src/world/protocol', ringCenter: 'src/world/versus',
};
const linked = (by) => (p, t) => (p.craft.link = { by, until: t + 400, family: 'slash' }),
  charged = (p) => (p.craft.charge = 100);
/** What is shown of each: whose it is, the slot (or `slash`), how far the other one stands off, what has to be there until he
 * presses it, the slots that come before and after with their ticks from there, the ticks at which his ward takes a blow, and those
 * at which there is a picture. */
export const scenes = {
  cut: { calling: 'sword', slot: 'slash', apart: 1.8, frames: [10, 24, 36, 44, 52, 64] },
  moon: { calling: 'sword', slot: 'q', apart: 4, more: [[70, 'q']], frames: [10, 24, 36, 46, 60, 80, 100, 112, 124] },
  flyblade: { calling: 'sword', slot: 'e', apart: 5.5, frames: [10, 24, 36, 46, 56, 68] },
  wheel: { calling: 'sword', slot: 'r', apart: 2.6, needs: (p) => (p.craft.heat = 100), frames: [10, 24, 38, 54, 70, 100, 130, 160, 200] },
  wheel_out: { calling: 'sword', slot: 'r', apart: 5.5, needs: (p) => (p.craft.heat = 100), more: [[90, 'r']], frames: [84, 100, 115, 128, 136, 145] },
  issen: { calling: 'sword', slot: 'f', apart: 4, needs: (p, t, foe, zone) => zone.openUntil.set(foe.id, t + 90), frames: [6, 18, 30, 42, 50, 62] },
  punch: { calling: 'fist', slot: 'slash', apart: 1.5, frames: [10, 24, 36, 44, 52, 64] },
  thunder: { calling: 'fist', slot: 'q', apart: 3, frames: [10, 24, 36, 44, 56, 70, 78, 84, 96] },
  ward: { calling: 'fist', slot: 'e', apart: 1.8, more: [[30, 'e']], blows: [24, 44, 62], frames: [10, 24, 40, 56, 70, 84] },
  quake: { calling: 'fist', slot: 'r', apart: 2.4, needs: (p) => (p.craft.blows = 100), frames: [10, 24, 36, 48, 80, 100, 124, 134, 146] },
  chain_thrust: { calling: 'fist', slot: 'f', apart: 2, needs: linked('rush'), frames: [10, 24, 36, 46, 56, 68] },
  chain_push: { calling: 'fist', slot: 'f', apart: 2, needs: linked('ward_out'), frames: [10, 24, 36, 46, 56, 68] },
  chain_whirl: { calling: 'fist', slot: 'f', apart: 1.8, needs: linked('quake'), frames: [10, 24, 36, 46, 56, 68] },
  stroke: { calling: 'seal', slot: 'slash', apart: 3.4, frames: [10, 24, 36, 46, 56, 68] },
  array: { calling: 'seal', slot: 'e', apart: 4.2, frames: [10, 24, 36, 46, 60, 90, 120, 150, 180] },
  grand: { calling: 'seal', slot: 'r', apart: 4.2, needs: charged, more: [[-100, 'e']], frames: [10, 24, 36, 48, 60, 90] },
  unseal: { calling: 'seal', slot: 'f', apart: 4.2, more: [[-100, 'e']], frames: [10, 24, 36, 46, 56, 68] },
  star: { calling: 'seal', slot: 'q', apart: 6, more: [[-100, 'e']], frames: [10, 24, 36, 46, 60, 90] },
  unseal_great: { calling: 'seal', slot: 'f', apart: 4.2, needs: charged, more: [[-220, 'e'], [-110, 'r']], frames: [10, 24, 36, 46, 56, 68] },
};

/** Milliseconds of the page's clock at which a match begins. */
let begins = 5e6;
export class Match {
  /** `page` draws, as in world-motion-stage.mjs. `mine` and `theirs` are callings, `press` says for a tick and a fighter which
   * keys he holds and where he goes, and `delay` counts in milliseconds, one way. */
  constructor(M, page, { mine, theirs, press, delay, setup }) {
    Object.assign(this, { M, page, press, delay, ack: 0, seq: 0, owed: 0, sent: 0, held: 0, holds: 0, up: [], down: [] });
    this.spar = new M.Spar('m', [mine, theirs].map((calling, i) => ({
      id: ['me', 'p1'][i], name: ['Lam', 'Vân'][i], blade: 'slash', calling, auto: false, session: true, falls: true, arts: true, still: true,
      numbers: M.withArts(M.numbers(calling), calling, true),
    })), 0);
    const { z: zone } = this.spar;
    this.people = ['me', 'p1'].map((id) => zone.people.get(id));
    for (const p of this.people) p.latency = Math.round((delay * M.HZ) / 1000);
    while (zone.t < this.spar.begins - 40) this.spar.step();
    zone.events.length = 0;
    setup(this.people, zone, M);
    this.interest = new M.Interest();
    const hero = M.freshHero('Lam', mine);
    M.unlock(hero, [...M.features], 0);
    this.link = new M.WorldLink(() => {}, () => {});
    this.link.take({ op: 'welcome', me: 'me', epoch: 'match' + begins, hero, receipt: '' });
    this.now = begins += 1e6;
    this.link.send = (command) => {
      this.up.push({ at: this.now + this.delay, seq: ++this.seq, command: structuredClone(command) });
      return this.seq;
    };
  }
  /** Ticks since the first count ended. */
  get tick() {
    return this.spar.z.t - this.spar.begins;
  }
  step(dt) {
    const { link, page, M } = this;
    this.now += dt * 1000;
    this.owed += dt * M.HZ;
    for (; this.owed >= 1 - 1e-6; this.owed--) this.region();
    while (this.down[0]?.at <= this.now) {
      const word = M.decodeFrame(this.down.shift().bytes);
      link.take(word);
      if (word.op === 'frame') page.receive(link, this.now);
    }
    const self = link.actors.get('me');
    if (!link.frame || !self) return false;
    const { keys = 0, x = 0, z = 0 } = this.press(this.tick, 0),
      stick = { x, z },
      pressed = keys & ~this.held;
    this.held = keys;
    if (pressed || this.now - this.sent >= 48) {
      page.press(link.input({ ...stick, keys: pressed }), { ...stick, keys: pressed }, this.now, link);
      this.sent = this.now;
    }
    page.draw(link, dt, stick, this.now);
    return true;
  }
  region() {
    const { spar, people, M } = this,
      zone = spar.z,
      [me, foe] = people;
    for (; this.up[0]?.at <= this.now; this.up.shift()) {
      const { command, seq } = this.up[0];
      if (command.op !== 'input') continue;
      me.input = { ...command.data, keys: command.data.keys | me.input.keys };
      this.ack = seq;
    }
    me.lastInput = foe.lastInput = zone.t;
    // The page of the other one, too, sends a key once, or what lets go of a ward would begin it and let go of it at once.
    const { keys = 0, x = 0, z = 0 } = this.press(this.tick, 1);
    foe.input = { x, z, keys: keys & ~this.holds };
    this.holds = keys;
    spar.step();
    const early = zone.t % 4 !== 0;
    if (early && !zone.urgent.size) return;
    const frame = this.interest.frame(zone, me, this.ack, true, early, true);
    Object.assign(frame, { arena: true, combat: true, duel: { ...spar.view('me'), round: 1, wins: [0, 0] } });
    this.down.push({ at: this.now + this.delay, bytes: M.encodeFrame(frame) });
    if (!early) zone.events.length = 0;
  }
  close() {
    this.link.dispose();
  }
}
