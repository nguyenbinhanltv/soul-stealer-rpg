import * as T from 'three';
import { boons } from '../../world/huntingGrounds';
import { stylize } from '../stylized';
import { UNDER } from '../worldQuality';
import { GuildWorks, worksAt } from '../worldWorks';
import type { Land } from './land';

/** The works of a guild at the dock, and the stones of the hunting grounds, which are cut like its stele. */
export function raise(land: Land, preview: boolean) {
  const { surfaces, cover } = land,
    { env } = surfaces.context;
  const cloth = (map: T.Texture) =>
    stylize(new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.95 }), env, { rim: 0.2 });
  const lantern = surfaces.prop('ferry', 'ferry_lamp'),
    works = new GuildWorks(lantern, surfaces.painted, cloth, surfaces.flame, surfaces.lamp, surfaces.finish);
  cover.add(land.add(works.lanterns, worksAt.lanterns), 1.6, 2.4);
  cover.add(land.add(works.flag, worksAt.flag, 0.15), 1.4, 2.4);
  cover.add(land.add(works.stele, worksAt.stele, 0.15, 1, -0.1), 0.9, 1.75);
  land.add(works.shelf, worksAt.lanterns);
  land.lamps.add({ point: worksAt.lanterns, light: works.lanterns, glow: works.lanterns });
  if (!preview) return works;
  // Share the dock's carved stone and flame, independently of guild project visibility.
  for (const p of boons) {
    const marker = works.stele.clone();
    marker.visible = true;
    marker.traverse((o) => {
      if (o instanceof T.Sprite) o.renderOrder = UNDER.glow;
    });
    land.shade(p, 2.1);
    cover.add(land.still(marker, p, 0, 1.12, -0.14), 0.9, 1.9);
  }
  return works;
}
