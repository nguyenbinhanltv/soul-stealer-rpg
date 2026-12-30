/** A blow of his own hand goes through whatever stands on the pond as well: the great bell, bamboo, lanterns of the ferry, webs, dens and whirls of leaves. */
import type { Arc } from './callings/calling';
import { TOLL } from './config';
import { Math } from './exact';
import { cutLamps } from './ferry';
import { within } from './forms';
import { cutStalks } from './grove';
import { length, turnBetween } from './math';
import { cutDens } from './maze';
import { strikeBell } from './toll';
import { cutWebs } from './webs';
import { cutWhirls } from './wind';
import type { World } from './world';

export function sweepPlace(w: World, facing: number, arc: Arc): void {
  const { player } = w.state;
  const bellX = TOLL.x - player.x;
  const bellZ = TOLL.z - player.z;
  const aside = turnBetween(facing, Math.atan2(bellX, bellZ));
  if (within(arc, length(bellX, bellZ), aside, TOLL.radius)) strikeBell(w, 'cut', bellX, bellZ);
  cutStalks(w, facing, arc);
  cutLamps(w, facing, arc);
  cutWebs(w, facing, arc);
  cutDens(w, facing, arc);
  cutWhirls(w, facing, arc);
}
