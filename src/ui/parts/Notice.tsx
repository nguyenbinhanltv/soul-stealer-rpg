/** A short word to him, always in the same place. */
import type { ReactNode } from 'react';

interface NoticeProps {
  /** What it is about, before the words. */
  title?: string;
  /** The title is a name in Vietnamese. */
  named?: boolean;
  children: ReactNode;
  /** Something he asked for cannot be had. It is read out at once. */
  refused?: boolean;
  /** It gives figures of a realm. */
  stature?: boolean;
  /** Something else reads it out. */
  silent?: boolean;
}

export function Notice({ title, named, children, refused = false, stature, silent }: NoticeProps) {
  return (
    <div className="notes" role={silent ? undefined : refused ? 'alert' : 'status'} aria-hidden={silent} data-stature={stature || undefined}>
      <div className="note">
        <span className={'note__sub' + (refused ? ' world-alert' : '')}>
          {title && (
            <>
              <b className="note__title display" lang={named ? 'vi' : undefined}>
                {title}
              </b>
              {children && '· '}
            </>
          )}
          {children}
        </span>
      </div>
    </div>
  );
}
