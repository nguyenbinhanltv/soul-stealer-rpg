import { useT } from '../i18n/useT';
import { Frame, type FrameProps } from './hub/Frame';
import { Button } from './parts/Button';
import { exit } from './WorldEntry';

/** The one sheet of the open world, where the fight goes on. Without a way back it leads out of it altogether. */
export function Sheet({ className, ...props }: Omit<FrameProps, 'fight' | 't' | 'leave'>) {
  const t = useT('world');
  const names = ['world-panel', props.close && 'world-page', className].filter(Boolean).join(' ');
  return <Frame {...props} fight="runs" t={t} className={names} leave={<Button onClick={exit}>{t('world.leave')}</Button>} />;
}
