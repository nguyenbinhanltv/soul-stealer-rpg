import { useState } from 'react';

const KEY = 'hk-arena-read';
/** The match whose result he has read and closed. The server goes on telling of the last one until the next begins, so this
 * has to outlive a reload of the tab. */
export function useRead(): [read: string, close: (id: string) => void] {
  const [read, set] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) ?? '';
    } catch {
      return '';
    }
  });
  const close = (id: string) => {
    set(id);
    try {
      sessionStorage.setItem(KEY, id);
    } catch {
      // It is still closed for as long as the page lasts.
    }
  };
  return [read, close];
}
