/** A region with fighters in it and a page that looks on, both on a clock of their own: every run of it is the same. It
 * runs in Node, where nothing is drawn, and in a page with the real view. Nothing here may need either of them. */
export const modules = {
  Zone: 'src/world/zone', Interest: 'server/world/interest', encodeFrame: 'src/world/wire', decodeFrame: 'src/world/wire',
  WorldLink: 'src/net/world', freshHero: 'src/world/build', unlock: 'src/world/journey', key: 'src/world/protocol', HZ: 'src/world/protocol',
};
/** Takes what the stage needs out of the game, with whatever loads a module here. */
export async function gather(load, wanted = modules) {
  return Object.fromEntries(await Promise.all(Object.entries(wanted).map(async ([name, file]) => [name, (await load('/' + file + '.ts'))[name]])));
}

/** Milliseconds of the page's clock at which a stage begins. */
let begins = 1e6;

export class Stage {
  /** `page` draws: it has `receive(link, now)` and `draw(link, dt, stick, now, local)`. `script` says for a second and a
   * fighter which way he goes and which keys he holds. `delay` counts in milliseconds, one way, and `jitter` those that may come on top. */
  constructor(M, page, { callings, script, delay = 75, jitter = 0, home = { x: 0, z: 78 }, gap = 1.6, setup, turned }) {
    Object.assign(this, { M, page, script, delay, jitter, turned, lots: 77 });
    this.zone = new M.Zone('shore', 'motion', true);
    this.people = callings.map((calling, i) => {
      const hero = M.freshHero('Lam', calling);
      M.unlock(hero, ['realm', 'classes'], 0);
      const p = this.zone.join(i ? 'p' + i : 'me', hero, { x: home.x + ((i + 1) >> 1) * gap * (i % 2 ? 1 : -1), z: home.z + (i % 3) * 0.8 });
      return Object.assign(p, { auto: false, latency: Math.round(((delay + jitter / 2) * M.HZ) / 1000) });
    });
    this.zone.mobs.clear();
    setup?.(this.zone, home);
    this.interest = new M.Interest();
    this.link = new M.WorldLink(() => {}, () => {});
    this.link.take({ op: 'welcome', me: 'me', epoch: 'motion' + begins, hero: this.people[0].hero, receipt: '' });
    this.now = begins += 1e6;
    this.link.send = (command) => {
      this.up.push({ at: this.late(this.up), seq: ++this.seq, command: structuredClone(command) });
      return this.seq;
    };
    Object.assign(this, { up: [], down: [], seq: 0, ack: 0, tick: 0, second: 0, owed: 0, sent: 0, held: 0, moving: false });
  }

  /** When something that is sent now arrives. Nothing overtakes what was sent before it. */
  late(sent) {
    this.lots = (this.lots * 16807) % 2147483647;
    return Math.max(sent.at(-1)?.at ?? 0, this.now + this.delay + (this.jitter * this.lots) / 2147483647);
  }

  /** One picture later. False while the page knows nothing yet. */
  step(dt) {
    const { link, page } = this;
    this.second += dt;
    this.now += dt * 1000;
    this.owed += dt * this.M.HZ;
    for (; this.owed >= 1 - 1e-6; this.owed--) this.region();
    while (this.down[0]?.at <= this.now) {
      const word = this.M.decodeFrame(this.down.shift().bytes);
      link.take(word);
      if (word.op === 'frame') page.receive(link, this.now);
    }
    const self = link.actors.get('me');
    if (!link.frame || !self) return false;
    const { keys = 0, x = 0, z = 0 } = this.script(this.second, 0);
    const stick = { x, z };
    const pressed = keys & ~this.held;
    const moving = !!(x || z);
    this.held = keys;
    if (pressed || moving !== this.moving || this.now - this.sent >= 48) {
      page.press(link.input({ ...stick, keys: pressed }), { ...stick, keys: pressed }, this.now, link);
      this.sent = this.now;
    }
    this.moving = moving;
    page.draw(link, dt, stick, this.now);
    return true;
  }

  region() {
    const { interest, people, zone } = this;
    this.tick++;
    for (; this.up[0]?.at <= this.now; this.up.shift()) {
      const { command, seq } = this.up[0];
      if (command.op !== 'input') continue;
      people[0].input = { ...command.data, keys: command.data.keys | people[0].input.keys };
      people[0].lastInput = zone.t;
      this.ack = seq;
    }
    for (const [i, p] of people.entries()) {
      if (i) Object.assign(p, { input: { x: 0, z: 0, keys: 0, ...this.script(this.tick / this.M.HZ, i) }, lastInput: zone.t });
      this.turned?.(zone, p, this.tick / this.M.HZ);
    }
    zone.step();
    // A word goes out every fourth tick, and early if somebody has just begun something.
    const early = this.tick % 4 !== 0;
    if (early && !zone.urgent.size) return;
    this.down.push({ at: this.late(this.down), bytes: this.M.encodeFrame(interest.frame(zone, people[0], this.ack, false, early)) });
    if (!early) zone.events.length = 0;
  }

  close() {
    this.link.dispose();
  }
}
