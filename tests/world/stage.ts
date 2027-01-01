/** Just enough of a document for React to draw into, press buttons and let time pass. There is no layout here: what
 * has a place on the screen is measured in scripts/verify. */
import { act, type ReactNode } from 'react';
import { vi } from 'vitest';

class Knot {
  childNodes: Knot[] = [];
  parentNode: Knot | null = null;
  attributes: Record<string, string> = {};
  style: Record<string, unknown> = {
    setProperty(this: Record<string, unknown>, key: string, value: string) {
      this[key] = value;
    },
  };
  ownerDocument: unknown;
  namespaceURI = 'http://www.w3.org/1999/xhtml';
  constructor(
    readonly nodeType: number,
    readonly nodeName: string,
    public nodeValue = '',
  ) {
    this.ownerDocument = globalThis.document;
  }
  get tagName() {
    return this.nodeName;
  }
  get localName() {
    return this.nodeName.toLowerCase();
  }
  get firstChild(): Knot | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): Knot | null {
    return this.childNodes.at(-1) ?? null;
  }
  get nextSibling(): Knot | null {
    const all = this.parentNode?.childNodes ?? [];
    return all[all.indexOf(this) + 1] ?? null;
  }
  get previousElementSibling(): Knot | null {
    const all = this.parentNode?.childNodes ?? [];
    return all.slice(0, all.indexOf(this)).findLast((n) => n.nodeType === 1) ?? null;
  }
  get isConnected(): boolean {
    return this.nodeName === 'HTML' || !!this.parentNode?.isConnected;
  }
  get children(): Knot[] {
    return this.childNodes.filter((n) => n.nodeType === 1);
  }
  get textContent(): string {
    return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((n) => n.textContent).join('');
  }
  set textContent(text: string) {
    this.childNodes = text ? [Object.assign(new Knot(3, '#text', text), { parentNode: this })] : [];
  }
  insertBefore(node: Knot, before: Knot | null) {
    node.parentNode?.removeChild(node);
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node);
    node.parentNode = this;
    return node;
  }
  appendChild(node: Knot) {
    return this.insertBefore(node, null);
  }
  removeChild(node: Knot) {
    this.childNodes.splice(this.childNodes.indexOf(node), 1);
    node.parentNode = null;
    return node;
  }
  setAttribute(name: string, value: string) {
    this.attributes[name] = String(value);
  }
  removeAttribute(name: string) {
    delete this.attributes[name];
  }
  getAttribute(name: string) {
    return this.attributes[name] ?? null;
  }
  hasAttribute(name: string) {
    return name in this.attributes;
  }
  contains(node: Knot | null): boolean {
    return !!node && (node === this || this.contains(node.parentNode));
  }
  closest() {
    return null;
  }
  matches() {
    return false;
  }
  getClientRects() {
    return [{}];
  }
  focus() {
    Object.assign(globalThis.document, { activeElement: this });
  }
  /** Nothing in here can be found by its style. */
  querySelector() {
    return null;
  }
  /** Browsers answer with a promise, so an effect must not hand it on. */
  scrollIntoView() {
    return Promise.resolve();
  }
  addEventListener() {}
  removeEventListener() {}
}

const all = (at: Knot): Knot[] => at.childNodes.flatMap((n) => [n, ...all(n)]);

/** Draws into a page of its own. Call it with `vi.unstubAllGlobals()` afterwards. */
export async function stage(draw: () => ReactNode) {
  const none = { addEventListener() {}, removeEventListener() {} };
  const page = { ...none, nodeType: 9, activeElement: null as unknown, defaultView: globalThis };
  const document = page as never as Document;
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  for (const name of ['addEventListener', 'removeEventListener']) vi.stubGlobal(name, () => {});
  for (const name of ['HTMLElement', 'HTMLInputElement', 'HTMLIFrameElement', 'Element']) vi.stubGlobal(name, class {});
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const root = new Knot(1, 'HTML'),
    body = root.appendChild(new Knot(1, 'BODY'));
  Object.assign(document, {
    documentElement: root,
    body,
    activeElement: body,
    createElement: (name: string) => new Knot(1, name.toUpperCase()),
    createElementNS: (_: string, name: string) => new Knot(1, name),
    createTextNode: (text: string) => new Knot(3, '#text', text),
  });
  const { createRoot } = await import('react-dom/client');
  const react = createRoot(body as never as HTMLElement);
  const again = () => act(async () => react.render(draw()));
  await again();
  const find = (named: string, inside: Knot = body) =>
    all(inside).find((n) => n.nodeType === 1 && (n.attributes.class ?? '').split(' ').includes(named));
  const button = (label: string, nth = 0) => all(body).filter((n) => n.nodeName === 'BUTTON' && n.textContent === label)[nth];
  return {
    body,
    find,
    button,
    each: (name: string) => all(body).filter((n) => n.nodeName === name),
    nodes: () => all(body),
    again,
    text: (inside: Knot = body) => inside.textContent,
    /** As a finger does it: a locked button takes nothing. `nth` of several with the same words, from 0. */
    press: (label: string, nth?: number) =>
      act(async () => {
        const b = button(label, nth);
        if (!b) throw Error('No button ' + label + ' in ' + body.textContent);
        if ('disabled' in b.attributes) return;
        const props = Object.entries(b).find(([key]) => key.startsWith('__reactProps$'))![1] as { onClick?(): void };
        props.onClick?.();
      }),
    /** Needs `vi.useFakeTimers`. */
    pass: (ms: number) => act(async () => void vi.advanceTimersByTime(ms)),
    leave: () => act(async () => react.unmount()),
  };
}
