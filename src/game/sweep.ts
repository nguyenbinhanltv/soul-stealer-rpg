/** A blow of his own goes through whatever stands on the pond as well: the great bell, bamboo, lanterns of the ferry, webs, dens and whirls of leaves. */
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

/** `from`: where it starts, if that is not where he stands. */
export function sweepPlace(w: World, facing: number, arc: Arc, from: Readonly<{ x: number; z: number }> = w.state.player): void {
  const bellX = TOLL.x - from.x;
  const bellZ = TOLL.z - from.z;
  const aside = turnBetween(facing, Math.atan2(bellX, bellZ));
  if (within(arc, length(bellX, bellZ), aside, TOLL.radius)) strikeBell(w, 'cut', bellX, bellZ);
  cutStalks(w, facing, arc, from);
  cutLamps(w, facing, arc, from);
  cutWebs(w, facing, arc, from);
  cutDens(w, facing, arc, from);
  cutWhirls(w, facing, arc, from);
}
