/**
 * The one frame for pages, in every mode. The pages change inside it, and it knows none of them, nor the mode: the
 * words, the groups and what stays in sight are handed to it.
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as Pressed, type ReactNode, type RefObject } from 'react';
import type { Say } from '../../i18n';
import { Button } from '../parts/Button';
import { Foot } from '../parts/Confirm';
import { Menu } from '../screens/Menu';
import type { Group, Stop } from './way';

export type Notice = { text: string; refused?: boolean; again?(): string };

const LEAVE = ['Escape', 'ArrowUp', 'ArrowDown'];
/** A field keeps its letters to itself. The keys that leave it or walk the page go on as if pressed beside it. */
export function leaveField(event: Pressed) {
  const { key, target, nativeEvent } = event;
  if (!(target instanceof HTMLInputElement) || !LEAVE.includes(key) || nativeEvent.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  const { code, repeat } = nativeEvent;
  const again = new KeyboardEvent('keydown', { key, code, repeat, bubbles: true, cancelable: true });
  target.parentElement?.dispatchEvent(again);
}

export interface FrameProps {
  /** Whether the fight stands still as long as a page is open, or goes on under it. */
  fight: 'stops' | 'runs';
  /** The words of the mode it is used in. */
  t: Say;
  title: string;
  children: ReactNode;
  touch: boolean;
  /** One level back. Without it this is no page but a question that has to be answered. */
  close?: () => void;
  /** Where there is no way back: the way out. */
  leave?: ReactNode;
  /** Straight back to the fight, if there is one. */
  resume?: () => void;
  /** The groups of this mode, the one that the page is in, and how to get to another. */
  groups?: { all: readonly Group[]; at?: Group; enter(group: Group): void };
  /** In a fight that goes on: health and danger, which stay in sight beside the page. */
  safety?: ReactNode;
  /** The same in one line. */
  watch?: ReactNode;
  notice?: Notice;
  busy?: boolean;
  /** False while it fades out. */
  open?: boolean;
  /** The connection is gone. The page stays as it is and takes nothing until it is back. */
  waiting?: boolean;
  /** The page as it was left. */
  at?: Stop<string>;
  /** Told how far the middle of the free part of the screen lies from its middle. */
  shift?: (offset: number) => void;
  /** Over the whole screen, or on its left half. */
  wide?: boolean;
  left?: boolean;
  /** Names for the styles of a mode. */
  className?: string;
}

function Groups({ t, all, at, enter, row }: NonNullable<FrameProps['groups']> & { t: Say; row: RefObject<HTMLDivElement | null> }) {
  const here = useRef<HTMLButtonElement>(null);
  const [beyond, tell] = useState('');
  /** On which sides there are more of them than fit. */
  const measure = () => {
    const line = row.current;
    if (!line) return;
    const rest = line.scrollWidth - line.clientWidth - line.scrollLeft;
    tell([line.scrollLeft > 1 && 'left', rest > 1 && 'right'].filter(Boolean).join(' '));
  };
  // Where they do not all fit, the row moves along. Nothing else may move with it. Another language and larger letters
  // change the room they need while they stand there.
  useLayoutEffect(() => {
    const line = row.current;
    if (!line) return;
    const settle = () => {
      const button = here.current;
      if (button) line.scrollLeft = button.offsetLeft - (line.clientWidth - button.offsetWidth) / 2;
      measure();
    };
    settle();
    const observer = new ResizeObserver(settle);
    for (const each of [line, ...line.children]) observer.observe(each);
    return () => observer.disconnect();
  }, [at, row]);
  return (
    <div ref={row} className="hub-groups" role="group" aria-label={t('hub.groups')} data-beyond={beyond || undefined} onScroll={measure}>
      {all.map((group) => (
        <button key={group} ref={group === at ? here : undefined} type="button" aria-current={group === at ? 'page' : undefined} onClick={() => enter(group)}>
          {t(`hub.${group}`)}
        </button>
      ))}
    </div>
  );
}

export function Frame({
  fight,
  t,
  title,
  children,
  touch,
  close,
  leave,
  resume,
  groups,
  safety,
  watch,
  notice,
  busy,
  open = true,
  waiting,
  at,
  shift,
  wide,
  left,
  className,
}: FrameProps) {
  const ref = useRef<HTMLElement>(null),
    row = useRef<HTMLDivElement>(null),
    list = useRef<HTMLDivElement>(null);
  const from = useRef<Element>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  const usable = open && !waiting;
  useLayoutEffect(() => {
    if (open) from.current = document.activeElement;
  }, [open]);
  // Whoever goes back finds under his hand what he came from. A mode that has something better takes the focus itself.
  useEffect(() => {
    const back = from.current as HTMLElement | null;
    if (!open && back?.isConnected && !back.closest('[inert]')) back.focus({ preventScroll: true });
  }, [open]);
  // ResizeObserver only runs when the sheet itself changes size. Include side changes at the stone.
  useLayoutEffect(() => {
    const sheet = list.current?.parentElement;
    if (!sheet || !shift || !open || wide) return;
    const position = () => {
      const b = sheet.getBoundingClientRect();
      shift(b.width >= innerWidth - 1 ? 0 : b.left < 1 ? -b.width / 2 : b.width / 2);
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(sheet);
    window.addEventListener('resize', position);
    return () => {
      window.removeEventListener('resize', position);
      observer.disconnect();
      shift(0);
    };
  }, [shift, open, left, wide]);
  useLayoutEffect(() => {
    if (!usable) return;
    if (at && list.current) list.current.scrollTop = at.top;
    // Whoever walks along the groups stays on their row, which is there on every page.
    if (row.current?.contains(document.activeElement)) return;
    const kept = at?.focus;
    (kept?.isConnected && kept.getClientRects().length ? kept : ref.current)?.focus({ preventScroll: true });
  }, [usable, at]);
  // What had the focus may be gone with an answer, or locked until it comes. The keys go on working from the page
  // itself, and from that button again as soon as it is free.
  useEffect(() => {
    const on = document.activeElement;
    if (!usable || (on !== document.body && on !== ref.current)) return;
    const kept = at?.focus;
    const free = kept?.matches('button:enabled') && kept.getClientRects().length ? kept : ref.current;
    if (free !== on) free?.focus({ preventScroll: true });
  });
  const shown = waiting ? { text: t('hub.checking') } : busy ? { text: t('hub.sending') } : notice;
  const back = t(fight === 'stops' ? 'hub.resume' : 'hub.rejoin');
  // What comes and goes stands beside the title. Where there is a row of groups, that would push it about, so there it
  // stands under the page, which gives it the room.
  const said = (
    <>
      {watch}
      {shown?.refused ? (
        <span key="refused" role="alert" className="hub-refused">
          {shown.text}
        </span>
      ) : (
        <span key="status" role="status" className={busy && !waiting ? 'hub-sending' : undefined}>
          {shown?.text}
        </span>
      )}
    </>
  );
  const asked = <div className="hub-foot" ref={setFoot} />;
  const names = [
    'settings',
    'hub-sheet',
    close && 'hub-page',
    close && `hub-page--${fight}`,
    waiting && 'hub-sheet--waiting',
    groups && 'hub-page--groups',
    wide && 'hub-wide',
    left && 'hub-left',
    className,
  ];
  return (
    <Menu ref={ref} className={names.filter(Boolean).join(' ')} open={usable} modal labelledBy="hub-title">
      {safety && (
        <aside className="hub-safety" aria-label={t('hub.state')}>
          {safety}
        </aside>
      )}
      <div
        className="settings__sheet"
        onKeyDownCapture={leaveField}
        onFocusCapture={(e) => {
          if (at) at.focus = e.target;
        }}
      >
        <header className="hub-head">
          <h2 className="menu__title display" id="hub-title">
            {title}
          </h2>
          {resume && fight === 'stops' && <span className="hub-stopped">{t('hub.stopped')}</span>}
          {!groups && said}
        </header>
        {groups && <Groups t={t} row={row} {...groups} />}
        <div
          ref={list}
          className="settings__list"
          tabIndex={0}
          onScroll={(e) => {
            if (at && usable) at.top = e.currentTarget.scrollTop;
          }}
        >
          <div className="settings__part">
            <Foot value={foot}>{children}</Foot>
          </div>
        </div>
        {groups ? (
          <div className="hub-said">
            {said}
            {asked}
          </div>
        ) : (
          asked
        )}
        <div className="settings__foot">
          {close ? (
            <Button hint={touch ? undefined : 'Esc'} onClick={close}>
              {t('hub.close')}
            </Button>
          ) : (
            leave
          )}
        </div>
        {resume && (
          <button
            className="hub-return"
            aria-label={back}
            onKeyDown={(e) => {
              if (e.repeat) e.preventDefault();
            }}
            onClick={resume}
          >
            {back}
          </button>
        )}
      </div>
    </Menu>
  );
}
