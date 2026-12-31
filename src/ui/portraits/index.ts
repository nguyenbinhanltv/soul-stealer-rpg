/** The faces of those who fight, large. A page fetches only the ones that it shows. */
import { figureOf, type Figure } from '../../render/figures';
import type { BodyId } from '../../world/bodies';
import type { Calling } from '../../world/callings';
import fistF from './fist-f.png';
import fistM from './fist-m.png';
import fist from './fist.png';
import sealF from './seal-f.png';
import sealM from './seal-m.png';
import seal from './seal.png';
import swordF from './sword-f.png';
import swordM from './sword-m.png';
import sword from './sword.png';

const portraits: Readonly<Record<Figure, string>> = {
  ...{ 'sword-m': swordM, 'sword-f': swordF, 'fist-m': fistM, 'fist-f': fistF, 'seal-m': sealM, 'seal-f': sealF },
  ...{ ronin: sword, vophu: fist, transu: seal },
};
export const portraitOf = (calling?: Calling, body?: BodyId) => portraits[figureOf(calling, body)];
