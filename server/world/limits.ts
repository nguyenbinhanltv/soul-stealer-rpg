import type { IncomingMessage } from 'node:http';

/** So many requests for each address in a minute, or in whatever `window` is. One noisy visitor uses up their own allowance,
 * nobody else's. */
export class Budget {
  private used = new Map<string, number>();
  private start = -Infinity;
  constructor(
    private limit: number,
    private clock: () => number = Date.now,
    private room = 4000,
    private window = 60_000,
  ) {}
  private slot(who: string) {
    const now = this.clock();
    if (now - this.start >= this.window) {
      this.start = now;
      this.used.clear();
    }
    // Past this many addresses in one window the newcomers share one allowance, so the table cannot grow without end.
    return this.used.has(who) || this.used.size < this.room ? who : '';
  }
  spent(who: string) {
    return (this.used.get(this.slot(who)) ?? 0) >= this.limit;
  }
  take(who: string) {
    const key = this.slot(who),
      n = (this.used.get(key) ?? 0) + 1;
    this.used.set(key, n);
    return n <= this.limit;
  }
  get size() {
    return this.used.size;
  }
}

/** Reads that may wait in the queue of the store at the same time. The rest are refused at once,
 * so the queue stays short enough for rewards and checkpoints whatever arrives from outside. */
export class Slots {
  private active = 0;
  constructor(private limit: number) {}
  async run<T>(job: () => Promise<T>): Promise<T> {
    if (this.active >= this.limit) throw new Busy();
    this.active++;
    try {
      return await job();
    } finally {
      this.active--;
    }
  }
}
export class Busy extends Error {}

/** Who is asking. A header is only believed when WORLD_ADDRESS_HEADER names it, and that has to be one
 * the proxy in front always overwrites, or a visitor could claim a new address with every request.
 * An IPv6 visitor owns a whole /64, so that is what counts as one address. */
export function address(req: Pick<IncomingMessage, 'headers' | 'socket'>, header = '') {
  const given = header ? req.headers[header.toLowerCase()] : undefined;
  const raw = (typeof given === 'string' && given.length <= 45 && given) || req.socket.remoteAddress || '';
  const ip = raw.replace(/^::ffff:(?=\d+\.)/i, '');
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [],
    right = tail ? tail.split(':') : [];
  const all =
    tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all
    .slice(0, 4)
    .map((part) => part.replace(/^0+(?=.)/, ''))
    .join(':');
}
