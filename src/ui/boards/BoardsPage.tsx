/** Bảng xếp hạng: one page for every mode, with a tab for each of them. The lobby, the open world and the arena all open
 * this one. Each hands in what it can draw, and the names and the order are here. */
import type { ReactNode } from 'react';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import type { Stop } from '../hub/way';
import { Tabs, type Tab } from '../tower/Tabs';
import '../../styles/boards.css';

const NAMES = { tower: 'glossary.tower', realm: 'glossary.realm', dungeons: 'ladders.dungeons', arena: 'glossary.arena' } as const;
export type BoardId = keyof typeof NAMES;
/** What is not in here has no tab. */
export type Boards = Partial<Record<BoardId, () => ReactNode>>;

export function BoardsPage({ mode, at, boards, first }: { mode: ModeId; at: Stop<string>; boards: Boards; first?: BoardId }) {
  const t = useT(mode);
  const tabs = (Object.keys(NAMES) as BoardId[]).flatMap((id): Tab[] => {
    const show = boards[id];
    return show ? [[id, t(NAMES[id]), show]] : [];
  });
  // Nothing to choose from, so there is no row for it.
  if (tabs.length < 2) return tabs[0]?.[2]();
  return <Tabs at={at} label={t('ladders.tabs')} tabs={tabs} first={first} />;
}
