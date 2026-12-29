import { useT } from '../i18n/useT';
import type { Hero } from '../world/build';
import { enabled } from '../world/journey';
import { Button } from './parts/Button';

/** Whether the own shadow in the arena, which others fight, carries the own name. */
export function Lend({ hero, toggle, busy }: { hero: Hero; toggle: () => void; busy?: boolean }) {
  const t = useT('world');
  if (!hero.linked || !enabled(hero, 'arena')) return null;
  return (
    <>
      <p>{t('arena.lendText')}</p>
      <Button disabled={busy} onClick={toggle}>
        {t(hero.journey?.friends?.shade ? 'arena.unlend' : 'arena.lend')}
      </Button>
    </>
  );
}
