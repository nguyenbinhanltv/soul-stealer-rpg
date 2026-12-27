import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer, resolveConfig, type ViteDevServer } from 'vite';
import { expect, it } from 'vitest';

it('keeps local save files outside the dev server while retaining Vite’s other exclusions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'hk-private-'));
  let server: ViteDevServer | undefined;
  try {
    await mkdir(join(root, '.data'));
    await writeFile(join(root, '.data', 'example.txt'), 'private fixture');
    await writeFile(join(root, 'example.txt'), 'public fixture');
    const defaults = await resolveConfig({ configFile: false }, 'serve');
    server = await createServer({
      root,
      configFile: resolve('vite.config.ts'),
      logLevel: 'silent',
      server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    });
    expect(server.config.server.fs.deny).toEqual(expect.arrayContaining(defaults.server.fs.deny));
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw Error('Missing local fixture port');
    const origin = 'http://127.0.0.1:' + address.port;
    expect(await (await fetch(origin + '/example.txt')).text()).toEqual('public fixture');
    const denied = await fetch(origin + '/.data/example.txt');
    expect(denied.status).toBe(403);
    expect(await denied.text()).not.toContain('private fixture');
  } finally {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  }
});
