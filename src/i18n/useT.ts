import { useSyncExternalStore } from 'react';
import type { ModeId } from '../modes';
import { languageOf, type Say, speakers, subscribe } from './index';

/** The words of a mode, for a component. It draws again when the language changes. */
export function useT(mode: ModeId): Say {
  const language = () => languageOf(mode);
  return speakers[useSyncExternalStore(subscribe, language, language)];
}
