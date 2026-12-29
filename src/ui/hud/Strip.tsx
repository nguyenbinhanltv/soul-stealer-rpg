/** The one place for news of the fight. */
import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/useT';
import { inWords } from '../notices';
import { Notice } from '../parts/Notice';
import { hud, type HudBanner } from '../store';
import { HOLD_MS, VIETNAMESE } from './Banners';
import { reel, type Reel } from './queue';

/** Follows the store itself: two pieces of news can come within one frame, and a render would only see the second. */
export function useNews(active: boolean): HudBanner | null {
  const [now, show] = useState<HudBanner | null>(null);
  const line = useRef<Reel | null>(null);
  useEffect(() => {
    const news = (line.current = reel(show, HOLD_MS));
    let last: HudBanner | null = null;
    const read = () => {
      const { banner } = hud.get();
      if (banner === last) return;
      last = banner;
      news.tell(banner);
    };
    read();
    const leave = hud.subscribe(read);
    return () => {
      leave();
      news.end();
    };
  }, []);
  useEffect(() => line.current?.run(active), [active]);
  return now;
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
