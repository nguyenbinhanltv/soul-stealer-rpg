/** Line icons on a 24-unit grid, drawn in the current text colour. */
import type { BiomeId } from '../../game/types';

export type IconName = BiomeId | 'map' | 'party' | 'pause' | 'performance' | 'slash' | 'dash' | 'volley' | 'fist' | 'rush' | 'brush' | 'array' | 'wheel' | 'sound' | 'silence' | 'settings';

interface Drawing {
  path: string;
  /** Copies of the path turned evenly around the centre. */
  turns?: number;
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
  slash: { path: 'M3.500 18C6.500 9 12.500 4 21 4.500C15 7 9 11 3.500 18Z' },
  fist: { path: 'M5 12V8.500A2 2 0 0 1 9 8.500V11M9 8.300V7A2 2 0 0 1 13 7V10.800M13 8A2 2 0 0 1 17 8V11.500M17 9.800A1.800 1.800 0 0 1 20.600 9.800V14C20.600 18 17.500 20.500 13 20.500C8 20.500 5 17.500 5 13V12C8 10.700 12.500 10.900 13.500 13C13.500 14.800 11.500 15.300 9 15' },
  // Two blows, one after the other.
  rush: { path: 'M3 8H13M9.500 4.500L13 8L9.500 11.500M9 16H20.500M17 12.500L20.500 16L17 19.500' },
  // A brush and the stroke that it leaves.
  brush: { path: 'M20.500 3.500L11.500 12.500M13 14L10 11C7.500 11.500 6.500 14 5.500 18.500C10 17.500 12.500 16.500 13 14M3.500 21C9 19.800 14 20 20.500 21' },
  // A ring drawn on the ground, with a sign in it.
  array: { path: 'M12 3.500A8.500 8.500 0 1 0 12.010 3.500M12 7.500V16.500M8.500 10H15.500M8.500 14H15.500' },
  dash: { path: 'M3 8H10M5 12H12M3 16H10M14 6L20 12L14 18' },
  wheel: { path: 'M12 8.500L10.500 3.500C13.500 2.300 17 3 19 5M12 8.500C10.800 8.500 9.600 9.100 9 10', turns: 4 },
  volley: { path: 'M12 20V3.500M10 7.500L12 3.500L14 7.500M8.800 20L4.500 7M4 11.300L4.500 7L7.600 9.900M15.200 20L19.500 7M20 11.300L19.500 7L16.400 9.900' },
};

export function Icon({ name }: { name: IconName }) {
  const { path, turns = 1 } = DRAWINGS[name];
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {Array.from({ length: turns }, (_, i) => (
        <path key={i} d={path} transform={i ? `rotate(${(360 / turns) * i} 12 12)` : undefined} />
      ))}
    </svg>
  );
}
