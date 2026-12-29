/** A line of the dictionary with something drawn inside it, wherever the language puts that. */
import type { ReactNode } from 'react';

/** What the line is filled with in its place. */
export const GAP = '\uFFFC';

export function Within({ line, children }: { line: string; children: ReactNode }) {
  const [before, after = ''] = line.split(GAP);
  return (
    <>
      {before}
      {children}
      {after}
    </>
  );
}
