import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as Pressed, type ReactNode } from 'react';
import { useT } from '../i18n/useT';
import { Button } from './parts/Button';
import { Foot } from './parts/Confirm';
import { Menu } from './screens/Menu';
import { exit } from './WorldEntry';

/** One page on the way to the one that is open. It is found again as it was left. */
export type Stop<Page extends string> = { id: number; page: Page; tab?: string; top: number; focus?: HTMLElement };
export type Notice = { text: string; refused?: boolean };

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

/** The one sheet of the open world. Its pages change inside it. */
export function Sheet({
  title,
  watch,
  children,
  close,
  touch,
  notice,
  busy,
  open = true,
  waiting,
  at,
  safety,
  resume,
  wide,
  left,
  shift,
}: {
  title: string;
  watch?: ReactNode;
  children: ReactNode;
  close?: () => void;
  touch: boolean;
  notice?: Notice;
  busy?: boolean;
  /** False while it fades out. */
  open?: boolean;
  /** The connection is gone. The page stays as it is and takes nothing until it is back. */
  waiting?: boolean;
  at?: Stop<string>;
  shift?: (offset: number) => void;
  safety?: ReactNode;
  resume?: () => void;
  wide?: boolean;
  left?: boolean;
}) {
  const t = useT('world');
  const ref = useRef<HTMLElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  const usable = open && !waiting;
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
  const shown = waiting ? { text: 'Đang đối chiếu…' } : busy ? { text: 'Đang gửi…' } : notice;
  return (
    <Menu
      ref={ref}
      className={
        'settings world-panel' +
        (close ? ' world-page' : '') +
        (waiting ? ' world-panel--waiting' : '') +
        (wide ? ' hub-wide' : '') +
        (left ? ' hub-left' : '') +
        (at?.page === 'market' ? ' hub-market' : '')
      }
      open={usable}
      modal
      labelledBy="world-title"
    >
      {safety && (
        <aside className="hub-safety" aria-label="Tình trạng trong trận">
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
        <header className="world-panel__heading">
          <h2 className="menu__title display" id="world-title">
            {title}
          </h2>
          {watch}
          {shown?.refused ? (
            <span key="refused" role="alert" className="world-alert">
              {shown.text}
            </span>
          ) : (
            <span key="status" role="status" className={busy && !waiting ? 'world-sending' : undefined}>
              {shown?.text}
            </span>
          )}
        </header>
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
        <div className="world-foot" ref={setFoot} />
        <div className="settings__foot">
          {close ? (
            <Button hint={touch ? undefined : 'Esc'} onClick={close}>
              Đóng
            </Button>
          ) : (
            <Button onClick={exit}>{t('world.leave')}</Button>
          )}
        </div>
        {resume && (
          <button
            className="hub-return"
            aria-label="Về trận"
            onKeyDown={(e) => {
              if (e.repeat) e.preventDefault();
            }}
            onClick={resume}
          >
            Về trận
          </button>
        )}
      </div>
    </Menu>
  );
}
