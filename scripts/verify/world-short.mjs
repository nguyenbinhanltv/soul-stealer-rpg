/** A disposable build of the server with shorter rounds, or two browsers would need a quarter of an hour in the arena. */
import assert from 'node:assert/strict';
import { build } from 'vite';

/** Seconds: a round, the pause before the next one, when a search widens, brings a machine and offers a shadow, and how long somebody without
 * a connection is waited for. */
export const short = { round: 8, rest: 6, widens: 4, machine: 8, shade: 9 },
  patience = 10;
/** Gives back where the bundle lies. Every check has a folder of its own. */
export async function shortServer(folder) {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'short-rounds',
        enforce: 'pre',
        transform(source, id) {
          // How soon a process counts as lost is not what this looks at, and a busy machine starts them slowly.
          if (id.endsWith('/server/world/host.ts')) return source.replace(/(now - heartbeat > )[\d_]+/, (_, limit) => limit + 30000);
          if (id.endsWith('/server/world/referee.ts')) return source.replace(/(const patience = )\d+/, (_, name) => name + patience);
          if (!id.endsWith('/src/world/versus.ts')) return;
          return Object.entries(short).reduce((code, [name, seconds]) => {
            const all = new RegExp(`(export const (?:roundTimes|searching) = \\{[^}]*\\b${name}: )\\d+`);
            assert(all.test(code), 'No time called ' + name);
            return code.replace(all, '$1' + seconds);
          }, source);
        },
      },
    ],
    build: {
      ssr: 'server/world/main.ts',
      target: 'node24',
      outDir: 'artifacts/' + folder,
      emptyOutDir: true,
      rollupOptions: { output: { entryFileNames: 'main.mjs' } },
    },
  });
  return 'artifacts/' + folder + '/main.mjs';
}
