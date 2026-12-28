/** A page of the open world is fetched when somebody goes there, and with it the words that are on it. */
import { type ComponentType, lazy } from 'react';
import { ready } from '../i18n';
import { Stale } from './screens/Stale';

export const worldPage = <P,>(page: () => Promise<{ default: ComponentType<P> }>) =>
  lazy(async () => {
    const words = ready('world').catch(() => undefined);
    const module = await page().catch(() => ({ default: Stale }));
    await words;
    return module;
  });
