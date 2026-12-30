import type { Hero } from '../world/build';
import { heritage } from '../world/heritage';
import { enabled, type Feature } from '../world/journey';
import type { Frame, Pose } from '../world/protocol';
import type { Dungeon } from '../world/runs';
import { WorldHeritage } from './WorldHeritage';
import { WorldTeaching } from './WorldTeaching';
import { WorldVersus } from './WorldVersus';
import { WorldMarket } from './WorldMarket';
import { WorldCommunity } from './WorldCommunity';
import { WorldRuns } from './WorldRuns';
import { WorldHunts } from './WorldHunts';
import { WorldHunt } from './WorldHunt';
import { WorldStable } from './WorldStable';
import { WorldArts } from './WorldArts';
import { WorldWorkshop } from './WorldWorkshop';
import { WorldStory } from './WorldStory';
import { WorldRealm } from './WorldRealm';
import { WorldChange } from './WorldChange';
import { WorldMerits } from './WorldMerits';
import { WorldPlan } from './WorldPlan';
import { WorldRelics } from './WorldRelics';
import type { PlainKey } from '../i18n';
import { WorldBoards } from './WorldBoards';
import { flags } from '../flags';
import { chosen } from '../world/callings';
import { Ladders } from './profile/Ladders';
import { Tasks } from './tasks/Tasks';
import { useT } from '../i18n/useT';
import { Button } from './parts/Button';
export const chapters = {
  plan: 'field.plan',
  merits: 'field.merits',
  memories: 'chronicle.memories',
  teaching: 'field.teaching',
  versus: 'things.duel',
  market: 'field.market',
  community: 'things.project0',
  runs: 'field.findParty',
  hunt: 'receipts.trip',
  stable: 'field.stable',
  arts: 'relics.art',
  realm: 'glossary.realm',
  calling: 'glossary.calling',
  story: 'field.story',
  workshop: 'field.workshop',
  professions: 'field.professions',
  relics: 'relics.title',
  hunts: 'hunts.title',
  boards: 'glossary.leaderboard',
  profile: 'ladders.title',
  tasks: 'tasks.title',
} as const satisfies Record<string, PlainKey>;
export type Page = keyof typeof chapters;
/** Pages that read what is only there while a feature is on. It can go off while the page is open. */
const needs: Partial<Record<Page, Feature>> = {
  plan: 'realm',
  merits: 'realm',
  realm: 'realm',
  calling: 'classes',
  stable: 'pets',
  relics: 'relics',
  hunts: 'hunts',
  tasks: 'daily_tasks',
};
export type AdventureProps = {
  hero: Hero;
  first?: import('./visit').Visit | null;
  hall?: import('../world/community').HallView;
  frame: Frame;
  self: Pose;
  send: (s: string) => void;
  track: (id: string) => void;
  open: (page: Page | 'forge' | 'map', tab?: string) => void;
  /** Tells the picture whose door is open. */
  near?: (kind?: Dungeon) => void;
  /** A command that is saved is still on its way. */
  busy?: boolean;
  /** Which one that is. */
  sending?: string;
  /** Where the page starts when it was not opened from its own list. */
  tab?: string;
};
/** Closed for now, or not there yet for this swordsman. What was reached in it is kept. */
function Closed({ page, open }: { page: Page } & Pick<AdventureProps, 'open'>) {
  const t = useT('world');
  return (
    <>
      <p className="world-unmet">{t('field.pageRests', { page: t(chapters[page]) })}</p>
      <Button onClick={() => open('map')}>{t('field.openMap')}</Button>
    </>
  );
}
/** With the hub there is one page of boards for all modes, whether or not the open world has any. */
const boardsOpen = (hero: Hero) => flags.hub || enabled(hero, 'boards');
/** The way to them from the pages that have been there longer. */
export function Boards({ hero, open }: Pick<AdventureProps, 'hero' | 'open'>) {
  const t = useT('world');
  return (
    <>
      {flags.hub && <Button onClick={() => open('profile')}>{t(chapters.profile)}</Button>}
      {boardsOpen(hero) && <Button onClick={() => open('boards')}>{t(chapters.boards)}</Button>}
      {enabled(hero, 'daily_tasks') && <Button onClick={() => open('tasks')}>{t(chapters.tasks)}</Button>}
    </>
  );
}
/** How far he is, in all three modes. */
function Profile({ hero }: Pick<AdventureProps, 'hero'>) {
  const { journey } = hero;
  return <Ladders mode="world" who={{ xp: hero.xp, passed: journey?.active ? journey.book.passed : undefined, calling: chosen(hero) }} />;
}
export function WorldAdventure({ page, ...args }: AdventureProps & { page: Page }) {
  const need = needs[page],
    closed = <Closed page={page} open={args.open} />;
  if (page === 'profile') return <Profile hero={args.hero} />;
  if (page === 'boards') return boardsOpen(args.hero) ? <WorldBoards {...args} /> : closed;
  if (need && !enabled(args.hero, need)) return closed;
  if ((page === 'workshop' || page === 'professions') && args.hero.journey?.bench)
    return <WorldWorkshop {...args} jobsFirst={page === 'professions'} />;
  if (page === 'plan') return <WorldPlan {...args} />;
  if (page === 'merits' && args.hero.journey?.merits)
    return (
      <>
        {(boardsOpen(args.hero) || enabled(args.hero, 'daily_tasks')) && (
          <div className="world-row">
            <Boards hero={args.hero} open={args.open} />
          </div>
        )}
        <WorldMerits {...args} />
      </>
    );
  if (page === 'memories' && heritage(args.hero)) return <WorldHeritage {...args} />;
  if (page === 'teaching') return <WorldTeaching {...args} />;
  if (page === 'versus' && args.hero.journey?.record) return <WorldVersus {...args} />;
  if (page === 'market' && args.hero.journey?.wallet) return <WorldMarket {...args} />;
  if (page === 'community' && args.hero.journey?.friends) return <WorldCommunity {...args} />;
  if (page === 'runs' && args.hero.journey?.runs) return <WorldRuns {...args} />;
  if (page === 'hunt' && args.hero.journey?.hunt) return <WorldHunt {...args} />;
  if (page === 'arts' && args.hero.journey?.arts) return <WorldArts {...args} />;
  if (page === 'stable' && args.hero.journey?.stable) return <WorldStable {...args} />;
  if (page === 'story') return <WorldStory {...args} />;
  if (page === 'realm') return <WorldRealm {...args} />;
  if (page === 'calling') return <WorldChange {...args} />;
  if (page === 'tasks') return <Tasks mode="world" />;
  if (page === 'relics') return <WorldRelics {...args} />;
  if (page === 'hunts' && args.hero.journey?.hunts) return <WorldHunts {...args} />;
  return closed;
}
