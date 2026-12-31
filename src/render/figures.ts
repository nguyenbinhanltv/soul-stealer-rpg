/** Which model everybody is drawn with: a man and a woman for each calling. All of them share the ronin's joints and the names of his clips. */
import { flags } from '../flags';
import { bodies, bodyOf, type BodyId } from '../world/bodies';
import type { Calling } from '../world/callings';

const NOW = {
  sword: { male: 'sword-m', female: 'sword-f' },
  fist: { male: 'fist-m', female: 'fist-f' },
  seal: { male: 'seal-m', female: 'seal-f' },
} as const satisfies Record<Calling, Record<BodyId, string>>;
/** One for each calling, as it was before. */
const BEFORE = {
  sword: { male: 'ronin', female: 'ronin' },
  fist: { male: 'vophu', female: 'vophu' },
  seal: { male: 'transu', female: 'transu' },
} as const satisfies Record<Calling, Record<BodyId, string>>;

/** What the parts of a model are named after, whoever wears them. How somebody moves goes by it as well, see actors/manners.ts. */
export type Rig = (typeof BEFORE)[Calling]['male'];
export type Figure = Rig | (typeof NOW)[Calling][BodyId];
const CALLINGS = Object.keys(NOW) as Calling[];
const owners = new Map<string, Calling>([BEFORE, NOW].flatMap((all) => CALLINGS.flatMap((calling) => bodies.map((body) => [all[calling][body], calling] as const))));

/** Those of before and those of now, whichever of them are drawn. */
export const ALL_FIGURES = [...owners.keys()] as readonly Figure[];
export const isFigure = (model: string): model is Figure => owners.has(model);
export const callingIn = (figure: Figure): Calling => owners.get(figure)!;
export const rigOf = (figure: Figure): Rig => BEFORE[callingIn(figure)].male;

const drawn: Readonly<Record<Calling, Readonly<Record<BodyId, Figure>>>> = flags.figures ? NOW : BEFORE;
export const figureOf = (calling: Calling = 'sword', body?: BodyId): Figure => drawn[calling][bodyOf(calling, body)];
/** Tâm Ma looks like the swordsman who looks at him, and to everybody else like the man with the sword. */
export const reflectionOf = (calling: Calling = 'sword', body?: BodyId): Figure => figureOf('sword', calling === 'sword' ? body : 'male');
/** Everybody who may be asked for, each once. */
export const figuresIn = (calling: Calling): readonly Figure[] => [...new Set(bodies.map((body) => drawn[calling][body]))];
export const FIGURES: readonly Figure[] = CALLINGS.flatMap(figuresIn);
/** Whoever is drawn for somebody whose own model is still on its way. */
export const STAND_IN: Figure = figureOf('sword', 'male');
/** The ronin's last eight clips come in a file of their own. Everybody else has all of theirs. */
export const learnsLate = (figure: Figure): boolean => figure === 'ronin';
