import { expect, it, vi } from 'vitest';
import type { IncomingMessage } from 'node:http';
import { address, Budget, Busy, Slots } from '../../server/world/limits';
import { SignIn } from '../../server/world/identity';

it('charges each address on its own, starts again every minute and keeps a bounded table', () => {
  let now = 1000;
  const budget = new Budget(100, () => now, 50);
  const spend = (who: string, n: number) => Array.from({ length: n }, () => budget.take(who)).filter(Boolean).length;
  expect(spend('A', 200)).toBe(100);
  expect(budget.spent('A')).toBe(true);
  expect(spend('B', 1)).toBe(1);
  expect(budget.spent('B')).toBe(false);
  for (let i = 0; i < 5000; i++) budget.take('visitor ' + i);
  expect(budget.size).toBeLessThanOrEqual(51);
  // The table is full, so a newcomer waits. Whoever was already counted does not.
  expect(budget.take('late')).toBe(false);
  expect(budget.take('B')).toBe(true);
  now += 60000;
  expect(budget.take('late')).toBe(true);
  expect(spend('A', 1)).toBe(1);
  expect(budget.size).toBe(2);
});

it('starts at most its limit of reads, refuses the rest at once and frees a place after success or failure', async () => {
  const slots = new Slots(16),
    ends: { resolve: () => void; reject: (e: Error) => void }[] = [];
  const job = vi.fn(() => new Promise<void>((resolve, reject) => ends.push({ resolve, reject })));
  const all = Array.from({ length: 1000 }, () => slots.run(job).catch((e: Error) => e));
  expect(job).toHaveBeenCalledTimes(16);
  ends.forEach((end, i) => (i % 2 ? end.resolve() : end.reject(Error('database'))));
  const result = await Promise.all(all);
  expect(result.filter((e) => e instanceof Busy)).toHaveLength(984);
  await expect(slots.run(async () => 'open')).resolves.toBe('open');
});

it('believes only the header it was told about and groups an IPv6 network', () => {
  const from = (remoteAddress: string, given?: string) =>
    ({
      socket: { remoteAddress },
      headers: given ? { 'cf-connecting-ip': given, 'x-real-ip': '198.51.100.1' } : {},
    }) as unknown as IncomingMessage;
  expect(address(from('10.0.0.1', '203.0.113.7'))).toBe('10.0.0.1');
  expect(address(from('10.0.0.1', '203.0.113.7'), 'CF-Connecting-IP')).toBe('203.0.113.7');
  expect(address(from('::ffff:127.0.0.1'), 'CF-Connecting-IP')).toBe('127.0.0.1');
  expect(address(from('x', '2001:0db8:0:1::5'), 'CF-Connecting-IP')).toBe('2001:db8:0:1');
  expect(address(from('x', '2001:db8:0:1:ffff:1:2:3'), 'CF-Connecting-IP')).toBe('2001:db8:0:1');
  expect(address(from('x', '2001:db8:0:2::5'), 'CF-Connecting-IP')).not.toBe(
    address(from('x', '2001:db8:0:1::5'), 'CF-Connecting-IP'),
  );
  expect(address(from('10.0.0.1', 'x'.repeat(60)), 'CF-Connecting-IP')).toBe('10.0.0.1');
});

it('does not let one address use up every place to sign in', async () => {
  const gate = new SignIn('http://127.0.0.1:1', {
    WORLD_OIDC_ISSUER: 'http://127.0.0.1:2',
    WORLD_OIDC_CLIENT_ID: 'game',
    WORLD_OIDC_SECRET: 'fixture',
    WORLD_OIDC_LOOPBACK_TEST: '1',
  });
  const oidc = await import('openid-client');
  const config = new oidc.Configuration(
    { issuer: 'http://127.0.0.1:2', authorization_endpoint: 'http://127.0.0.1:2/auth' },
    'game',
    'fixture',
  );
  oidc.allowInsecureRequests(config);
  Object.assign(gate, { config: Promise.resolve(config) });
  for (let i = 0; i < 40; i++) await gate.begin('', 'A');
  await expect(gate.begin('', 'A')).rejects.toThrow('Quá nhiều');
  await expect(gate.begin('', 'B')).resolves.toHaveProperty('url');
});
