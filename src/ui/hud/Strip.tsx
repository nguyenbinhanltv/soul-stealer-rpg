/** The one place for news of the fight. */
import { useEffect, useReducer } from 'react';
import { useT } from '../../i18n/useT';
import { inWords } from '../notices';
import { Notice } from '../parts/Notice';
import { hud, type HudBanner } from '../store';
import { HOLD_MS, VIETNAMESE } from './Banners';
import { NOTHING, queued, staysFor } from './queue';

/** Follows the store itself: two pieces of news can come within one frame, and a render would only see the second. */
export function useNews(): HudBanner | null {
  const [queue, dispatch] = useReducer(queued, NOTHING);
  useEffect(() => {
    let last: HudBanner | null = null;
    const read = () => {
      const { banner } = hud.get();
      if (banner === last) return;
      last = banner;
      dispatch(banner ? { type: 'show', banner, at: performance.now() } : { type: 'clear' });
    };
    read();
    return hud.subscribe(read);
  }, []);
  useEffect(() => {
    const { now } = queue;
    if (!now) return;
    const timer = setTimeout(() => dispatch({ type: 'over', id: now.id, at: performance.now() }), staysFor(queue, HOLD_MS[now.kind], performance.now()));
    return () => clearTimeout(timer);
  }, [queue]);
  return queue.now;
}

/** The announcer reads it out, so this is for the eye only. */
export function Strip({ banner: { kind, title, sub } }: { banner: HudBanner }) {
  const t = useT('tower');
  return (
    <Notice title={inWords(t, title)} named={VIETNAMESE.has(kind)} silent>
      {inWords(t, sub)}
    </Notice>
  );
}
