import * as T from 'three';
import type { Area, Hero } from '../../world/build';
import type { Frame } from '../../world/protocol';
import { LAYER_REFLECT } from '../contracts';
import { figureOf, folk, met, type Person } from '../worldFolk';
import { UNDER } from '../worldQuality';
import { plane } from './ground';
import type { Land } from './land';

/** The people of the story, each of whom stands there for whoever has got that far. */
export class People {
  /** Whoever of the story stands in this area for this player. */
  company: Person[] = [];
  readonly bodies: { who: Person; body: T.Group; figure: T.Mesh }[] = [];
  constructor(
    land: Land,
    private readonly area: Area,
  ) {
    const { surfaces } = land;
    for (const who of folk) {
      if (who.area !== area) continue;
      const body = new T.Group(),
        figure = surfaces.solid(figureOf(who.figure)),
        dark = plane(1.7, 1.3, surfaces.shadow);
      dark.position.y = 0.021;
      dark.renderOrder = UNDER.shade;
      body.add(figure, dark);
      land.cover.add(land.still(body, who, who.y, 1, who.turn), 0.6, 1.6);
      dark.layers.disable(LAYER_REFLECT);
      this.bodies.push({ who, body, figure });
    }
  }
  update(hero: Hero | undefined, frame: Frame | undefined, away: boolean) {
    this.company = away || frame?.arena ? [] : met(hero, this.area, frame?.warden);
    for (const { who, body } of this.bodies) body.visible = this.company.includes(who);
  }
  dispose() {
    for (const { figure } of this.bodies) figure.geometry.dispose();
  }
}
