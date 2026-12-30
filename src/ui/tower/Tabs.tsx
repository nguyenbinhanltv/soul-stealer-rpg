/** The parts of a page that is too long to stand in one piece. A page is found again at the tab it was left on. */
import { useRef, useState, type ReactNode } from 'react';
import { Choice } from '../parts/Choice';
import type { Stop } from '../hub/way';

export type Tab = readonly [id: string, name: string, show: () => ReactNode];

/** `first`: where it opens, if it was never left and nobody asked for another. */
export function Tabs({ at, label, tabs, first }: { at: Stop<string>; label: string; tabs: readonly Tab[]; first?: string }) {
  const [chosen, turn] = useState(at.tab ?? first);
  // One of them may close while it is open.
  const tab = tabs.some(([id]) => id === chosen) ? chosen! : tabs[0][0];
  const row = useRef<HTMLDivElement>(null);
  const to = (id: string) => {
    at.tab = id;
    turn(id);
    row.current?.closest('.settings__list')?.scrollTo(0, 0);
  };
  return (
    <>
      <div ref={row} className="page-tabs">
        <Choice label={label} className="choice--words" options={tabs.map(([value, name]) => ({ value, name, content: name }))} value={tab} onChange={to} />
      </div>
      {tabs.find(([id]) => id === tab)![2]()}
    </>
  );
}
