/** What a run has brought to the open world. The board has to have played it again first, so it comes a moment after the
 * place there. A trial of the day brings nothing, and neither does a run that has not left the first floor. */
import { useLayoutEffect, useRef } from 'react';
import { useT } from '../../i18n/useT';
import { useHud } from '../store';

export function Brought() {
  const t = useT('tower');
  const tower = useHud((s) => s.tower);
  const run = useHud((s) => (s.entry.state === 'placed' && !s.onTrial && s.wave > 1 ? s.entry.run : null));
  // The board may still have counted an earlier one after this.
  const brought = tower.state === 'kept' && run ? tower.brought?.find((it) => it.run === run) : undefined;
  const line = useRef<HTMLParagraphElement>(null);
  // The receipt arrives after signing. On a long run the sticky controls can cover the result.
  useLayoutEffect(() => {
    const row = line.current;
    const menu = row?.closest<HTMLElement>('.fallen');
    const actions = menu?.querySelector<HTMLElement>(':scope > .menu__actions');
    if (!row || !menu || !actions || !row.textContent) return;
    const showResult = () => {
      const signature = menu.querySelector('.signature');
      if (signature?.querySelector('input')) return;
      const end = Math.max(row.getBoundingClientRect().bottom, signature?.getBoundingClientRect().bottom ?? 0);
      const covered = end + 8 - actions.getBoundingClientRect().top;
      if (covered > 0) menu.scrollTop += Math.ceil(covered);
    };
    showResult();
    // Rotation can move the actions over the rank or its rename button. Leave manual scrolling alone.
    const resize = new ResizeObserver(showResult);
    resize.observe(menu);
    resize.observe(actions);
    return () => resize.disconnect();
  }, [brought?.run]);
  if (tower.state !== 'kept' || !run) return null;
  const { today } = tower;
  if (!today) return <p className="fallen__brought">{t('saves.nobody')}</p>;
  return (
    <p ref={line} className="fallen__brought" role="status">
      {brought && (brought.ash ? t('saves.brought', { ash: brought.ash, ...today }) : t('saves.dayFull', { most: today.most }))}
    </p>
  );
}
