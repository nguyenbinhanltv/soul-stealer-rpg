import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as Pressed, type ReactNode } from 'react';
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
}) {
  const ref = useRef<HTMLElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  const usable = open && !waiting;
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
      className={'settings world-panel' + (close ? ' world-page' : '') + (waiting ? ' world-panel--waiting' : '')}
      open={usable}
      modal
      labelledBy="world-title"
    >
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
            <Button onClick={exit}>Về sân hồ</Button>
          )}
        </div>
      </div>
    </Menu>
  );
}
