import { useSyncExternalStore } from 'react';
import type { ModeId } from '../modes';
import { languageOf, type Say, speakers, subscribe } from './index';

/** The words of a mode, for a component. It draws again when they arrive and when the language changes. */
export function useT(mode: ModeId): Say {
  const speaker = () => speakers[languageOf(mode)];
  return useSyncExternalStore(subscribe, speaker, speaker);
}
