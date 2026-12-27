import type { Hero } from '../world/build';
import type { Frame, Pose } from '../world/protocol';
import { WorldRealm } from './WorldRealm';
export const chapters = { realm: 'Võ cảnh' };
export type Page = keyof typeof chapters;
export type AdventureProps = {
  hero: Hero;
  frame: Frame;
  self: Pose;
  send: (s: string) => void;
  track: (id: string) => void;
  open: (page: Page) => void;
};
export function WorldAdventure({ page, ...args }: AdventureProps & { page: Page }) {
  if (page === 'realm') return <WorldRealm {...args} />;
  return null;
}
