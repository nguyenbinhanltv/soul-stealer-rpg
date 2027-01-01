/** Every icon of the game: lines on a 24-unit grid, drawn in the current text colour. */
import type { BiomeId } from '../../game/types';

export type IconName = BiomeId | 'map' | 'party' | 'pause' | 'performance' | 'slash' | 'dash' | 'volley' | 'fist' | 'rush' | 'brush' | 'array' | 'wheel' | 'sound' | 'silence' | 'settings' | 'book' | 'guard' | 'pierce' | 'whirl' | 'rain' | 'flash' | 'ward' | 'release' | 'quake' | 'chain' | 'drive' | 'push' | 'spin' | 'swap' | 'widen' | 'burst' | 'moon' | 'thunder' | 'star' | Landmark;
/** Places with a name on the map of the open world. */
type Landmark = 'dock' | 'ferry' | 'shrine' | 'gate' | 'boss' | 'bridge' | 'grove' | 'crossing' | 'ice';

interface Drawing {
  path: string;
  /** Copies of the path turned evenly around the centre. */
  turns?: number;
  /** The same thing in filled strokes of the brush, for a control as large as a thumb. */
  brushed?: string;
}

export const DRAWINGS: Record<IconName, Drawing> = {
  spring: { path: 'M12 11C9.300 9.300 8 6.700 9.300 3.900C10.400 3.200 11.400 3.700 12 4.900C12.600 3.700 13.600 3.200 14.700 3.900C16 6.700 14.700 9.300 12 11Z', turns: 5 },
  // An open lotus on the water.
  summer: { path: 'M12 16.500C9 13.500 9 8 12 4.500C15 8 15 13.500 12 16.500ZM9.700 13.300C7.600 12.300 6.300 10.200 6.200 7.600C7.600 7.700 8.900 8.200 9.900 9M14.300 13.300C16.400 12.300 17.700 10.200 17.800 7.600C16.400 7.700 15.100 8.200 14.100 9M12 16.500C8.300 17 4.800 15.300 3 12C4.300 11.500 5.700 11.400 7 11.600M12 16.500C15.700 17 19.200 15.300 21 12C19.700 11.500 18.300 11.400 17 11.600M5.500 20H18.500' },
  autumn: { path: 'M12 21.500V12M12 2.500L14 7L16.800 5.300L16.200 10.200L21.500 9L19.600 12.300L21.800 14L16 16.600L16.400 18.600L12 17.600L7.600 18.600L8 16.600L2.200 14L4.400 12.300L2.500 9L7.800 10.200L7.200 5.300L10 7Z' },
  winter: { path: 'M12 12V2.800M12 6.600L9.500 4.300M12 6.600L14.500 4.300', turns: 6 },
  map: { path: 'M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21ZM9 3V18M15 6V21' },
  party: { path: 'M2 20C2 12 15 12 15 20M8.5 4A4 4 0 1 0 8.501 4M15 5A3.5 3.5 0 0 1 15 12M16.5 14Q22 15 22 20' },
  pause: { path: 'M8.500 5.500V18.500M15.500 5.500V18.500' },
  performance: { path: 'M3 16.500L8 10.500L12 14L16.500 6.500L21 12.500' },
  sound: { path: 'M4 9.500H7.500L12 5.500V18.500L7.500 14.500H4ZM15.500 9A4.300 4.300 0 0 1 15.500 15M18 6.500A8 8 0 0 1 18 17.500' },
  silence: { path: 'M4 9.500H7.500L12 5.500V18.500L7.500 14.500H4ZM16 9.500L21 14.500M21 9.500L16 14.500' },
  settings: { path: 'M4 7H13M17.600 7H20M4 12H6.400M11 12H20M4 17H12M16.600 17H20M15.300 4.700A2.300 2.300 0 1 0 15.301 4.700M8.700 9.700A2.300 2.300 0 1 0 8.701 9.700M14.300 14.700A2.300 2.300 0 1 0 14.301 14.700' },
  slash: { path: 'M3.500 18C6.500 9 12.500 4 21 4.500C15 7 9 11 3.500 18Z', brushed: 'M2.4 16.8Q18.6 13.8 21.6 1.8Q21 14.4 10.2 18.6L9 17.4L10.8 15.6L6 18.6ZM6 19.8L9 18.6L4.2 22.2L1.8 22.2ZM13.2 13.8L18.6 9L15.6 13.2Z' },
  fist: { path: 'M5 12V8.500A2 2 0 0 1 9 8.500V11M9 8.300V7A2 2 0 0 1 13 7V10.800M13 8A2 2 0 0 1 17 8V11.500M17 9.800A1.800 1.800 0 0 1 20.600 9.800V14C20.600 18 17.500 20.500 13 20.500C8 20.500 5 17.500 5 13V12C8 10.700 12.500 10.900 13.500 13C13.500 14.800 11.500 15.300 9 15' },
  // Two blows, one after the other.
  rush: { path: 'M3 8H13M9.500 4.500L13 8L9.500 11.500M9 16H20.500M17 12.500L20.500 16L17 19.500' },
  // Both forearms, crossed.
  ward: { path: 'M12 2.500L20 5.500V11.500C20 16.500 16.500 20 12 21.500C7.500 20 4 16.500 4 11.500V5.500ZM4.500 6L17.800 17.500M19.500 6L6.200 17.500' },
  // And all that they have stopped goes out again.
  release: { path: 'M4 20.500Q12 14.500 20 20.500M12 14V3M8 7L12 3L16 7M7 13L4.500 9M17 13L19.500 9' },
  // Down into the ground, which breaks.
  quake: { path: 'M12 2V11.500M8 7.500L12 11.500L16 7.500M2.500 14H21.500M12 14L9.500 17.500L11.500 21.500M6.500 14L4 18.500M17 14L20 18.500' },
  // One blow after another, and the three that may end them: through everybody, against everybody, and round.
  chain: { path: 'M6.500 8A4 4 0 1 0 6.510 8M12 8A4 4 0 1 0 12.010 8M17.500 8A4 4 0 1 0 17.510 8' },
  drive: { path: 'M2.500 12H21.500M17 7.500L21.500 12L17 16.500M6.500 8.500Q4.500 12 6.500 15.500M11.500 6Q8.500 12 11.500 18' },
  push: { path: 'M3 8H12M8.500 4.500L12 8L8.500 11.500M3 16H12M8.500 12.500L12 16L8.500 19.500M16 3Q21.500 12 16 21' },
  spin: { path: 'M3.500 5.500Q12 1.500 20.500 5.500Q12 9.500 3.500 5.500M5.500 10.500Q12 14 18.500 10.500M8 15Q12 17.500 16 15M10.500 19.500Q12 20.500 14 19.500' },
  // Somebody and a circle, each on the way to where the other was.
  swap: { path: 'M7 12.500A4 4 0 1 0 7.010 12.500M17 3.500L20 7.500L17 11.500L14 7.500ZM4.500 10Q5 5 10.500 4.500M8.300 2.200L10.800 4.500L8.600 7M19.500 14Q19 19 13.500 19.500M15.700 17L13.200 19.500L15.400 21.800' },
  // A small circle that becomes a large one.
  widen: { path: 'M12 2.500A9.500 9.500 0 1 0 12.010 2.500M12 9A3 3 0 1 0 12.010 9M9.800 7L12 5L14.200 7M17 9.800L19 12L17 14.200M9.800 17L12 19L14.200 17M7 9.800L5 12L7 14.200' },
  // And one that breaks, with everything in it on its way out.
  burst: { path: 'M14.220 5.890A6.500 6.500 0 0 1 18.110 9.780M12 8.500V2M10 4L12 2L14 4', turns: 4 },
  // What stays out there after a Q: a moon with its two horns, a bolt over the ground, and a star with a line to it.
  moon: { path: 'M16.500 3.500A9 9 0 1 0 20.500 16.500A8 8 0 0 1 16.500 3.500ZM18.500 7V11M16.500 9H20.500' },
  thunder: { path: 'M13.500 2.500L7.500 11H12L10.500 17.500L16.500 9H12ZM4 20.500H20M7.500 17.500L6 20.500M16.500 17.500L18 20.500' },
  star: { path: 'M15 2.500L16.600 7.400L21.500 9L16.600 10.600L15 15.500L13.400 10.600L8.500 9L13.400 7.400ZM12 12L6.500 17.500M5 16.500A2.500 2.500 0 1 0 5.010 16.500' },
  // A brush and the stroke that it leaves.
  brush: { path: 'M20.500 3.500L11.500 12.500M13 14L10 11C7.500 11.500 6.500 14 5.500 18.500C10 17.500 12.500 16.500 13 14M3.500 21C9 19.800 14 20 20.500 21', brushed: 'M3 19.2Q4.8 12.6 9 13.2L11.4 15Q10.8 19.2 3 19.2ZM8.4 12L16.8 2.4L20.4 3L19.8 5.4L12 14.4ZM1.8 21.6Q16.2 18 19.8 10.8Q19.8 17.4 1.8 21.6Z' },
  // A ring drawn on the ground, with a sign in it.
  array: { path: 'M12 3.500A8.500 8.500 0 1 0 12.010 3.500M12 7.500V16.500M8.500 10H15.500M8.500 14H15.500' },
  dash: { path: 'M3 8H10M5 12H12M3 16H10M14 6L20 12L14 18', brushed: 'M10.8 3L18.6 2.4L13.2 8.4L18 8.4L6 21.6L10.2 12.6L4.8 12.6ZM2.4 11.4L6 7.2L4.2 10.8ZM15.6 15L22.2 11.4L18 15Z' },
  wheel: { path: 'M12 8.500L10.500 3.500C13.500 2.300 17 3 19 5M12 8.500C10.800 8.500 9.600 9.100 9 10', turns: 4 },
  volley: { path: 'M12 20V3.500M10 7.500L12 3.500L14 7.500M8.800 20L4.500 7M4 11.300L4.500 7L7.600 9.900M15.200 20L19.500 7M20 11.300L19.500 7L16.400 9.900', brushed: 'M4.8 18.6L10.8 2.4L12 12.6L10.8 10.2ZM9.6 21.6L18.6 1.8L17.4 11.4L15.6 8.4ZM15 20.4L21.6 9.6L20.4 16.2L19.2 14.4Z' },
  // One long thrust, and the air that it goes through.
  pierce: { path: 'M3 21L21 3M15.500 3.500L21 3L20.500 8.500M6 13.500L10.500 18M9.500 10.500L13.500 14.500', brushed: 'M1.8 22.2L4.2 18L19.2 3L22.8 1.2L21 4.8L6 19.8ZM5.4 11.4Q10.8 13.2 12.6 18.6Q8.4 14.4 5.400 11.4ZM9.6 7.8Q14.4 9.6 16.2 14.400Q12.6 10.800 9.6 7.8Z' },
  // The blades of Kiếm Luân, one after the other round him.
  whirl: { path: 'M10.400 5.600Q15.600 1.400 21.600 5.400Q22.600 8.400 21.400 11.400', turns: 3, brushed: 'M10.4 5.6Q15.6 1.4 21.6 5.4Q22.6 8.4 21.4 11.4Q18.6 5.6 10.4 5.6ZM18.3 13.8Q19.4 20.4 12.9 23.6Q9.8 23 7.8 20.4Q14.2 20.9 18.3 13.8ZM7.3 16.6Q1 14.2 1.5 7Q3.6 4.6 6.8 4.2Q3.2 9.5 7.3 16.6Z' },
  // The great sword comes down, and the others with it.
  rain: { path: 'M12 21.500V2.500M8.500 7H15.500M4.500 18V9.500M19.500 18V9.500', brushed: 'M12 22.8L9.6 18L10.2 8.4L6.6 8.4L6.6 6L10.8 6L10.8 1.8L13.2 1.8L13.2 6L17.4 6L17.4 8.4L13.8 8.4L14.4 18ZM4.2 19.8L3 16.2L3.6 10.2L4.8 10.2L5.4 16.2ZM19.8 19.8L18.600 16.2L19.2 10.2L20.4 10.2L21 16.2Z' },
  // The cut that opens behind him.
  flash: { path: 'M2.500 19.500Q12 13.500 21.500 4.500M12 6V18M6 12H18', brushed: 'M1.8 20.4Q9.6 12 22.2 3.6Q15 13.8 1.8 20.4ZM12 3.6L13.2 10.8L20.4 12L13.2 13.2L12 20.4L10.8 13.2L3.6 12L10.8 10.8Z' },
  book: { path: 'M2 4Q7 3 12 6Q17 3 22 4V20Q17 19 12 22Q7 19 2 20ZM12 6V22M5 9L9 10M15 10L19 9' },
  // The ring that closes around a blow, over two lines of ground.
  guard: { path: 'M12 3A5 5 0 1 0 12.01 3ZM4 16H20M7 20H17' },
  dock: { path: 'M6.2 7.4H17.8M12 3.9V6.2M8.5 7.4V15.5H15.5V7.4M12 15.5V18.9' },
  ferry: { path: 'M3.9 13.2L7.4 16.6H17.8L21.2 13.2H3.9ZM10.8 12V5.1L16.6 10.8H10.8' },
  shrine: { path: 'M6.2 17.8H17.8M8.5 17.8V7.4L12 5.1L15.5 7.4V17.8M12 9.7V14.3' },
  gate: { path: 'M3.9 6.2Q12 8.5 20.1 6.2M5.1 10.8H18.9M7.4 7.4L6.2 17.8M16.6 7.4L17.8 17.8' },
  boss: { path: 'M3.9 16.6L9.7 6.2L16.6 16.6ZM13.2 12L16.6 8.5L21.2 16.6H16.6' },
  bridge: { path: 'M3.9 15.5Q12 6.2 20.1 15.5M3.9 12Q12 2.8 20.1 12M6.2 10.8V14.3M12 7.4V10.8M17.8 10.8V14.3' },
  grove: { path: 'M9.7 17.8L8.5 5.1M8.5 9.7Q13.2 8.5 10.8 5.1M13.2 17.8L16.6 6.2M14.3 13.2L18.9 10.8M9.7 13.2L5.1 9.7' },
  crossing: { path: 'M7.4 3.9V20.1M16.6 3.9V20.1M7.4 7.4H16.6M7.4 12H16.6M7.4 16.6H16.6' },
  ice: { path: 'M5.1 5.1L10.8 9.7L7.4 14.3L14.3 16.6L16.6 20.1M10.8 9.7L17.8 7.4' },
};

/** The lines alone, for a drawing with a grid of its own. */
export function Strokes({ name }: { name: IconName }) {
  const { path, turns = 1 } = DRAWINGS[name];
  return Array.from({ length: turns }, (_, i) => (
    <path key={i} d={path} transform={i ? `rotate(${(360 / turns) * i} 12 12)` : undefined} />
  ));
}

export function Icon({ name, brushed }: { name: IconName; brushed?: boolean }) {
  const stroke = brushed && DRAWINGS[name].brushed;
  return (
    <svg className={stroke ? 'icon icon--brushed' : 'icon'} viewBox="0 0 24 24" aria-hidden="true">
      {stroke ? <path d={stroke} /> : <Strokes name={name} />}
    </svg>
  );
}
