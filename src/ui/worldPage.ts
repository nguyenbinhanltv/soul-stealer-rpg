/** A page of the open world is fetched when somebody goes there, and with it the words that are on it. */
import { type ComponentType, lazy } from 'react';
import { ready } from '../i18n';
import { Stale } from './screens/Stale';

export const worldPage = <P,>(page: () => Promise<{ default: ComponentType<P> }>) =>
  lazy(() =>
    Promise.all([page(), ready('world')])
      .then(([module]) => module)
      .catch(() => ({ default: Stale })),
  );
