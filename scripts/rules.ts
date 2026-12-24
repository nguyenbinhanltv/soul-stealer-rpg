/**
 * Puts the rules of the game into one file for the board server, which replays runs with it (src/game/replay.ts).
 * The first digits of its hash are the name of this version of the rules, in the page as well as on the server.
 */
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { nameOf } from '../server/shelf.ts';

const ENTRY = fileURLToPath(new URL('../src/game/replay.ts', import.meta.url));

export interface RulesBundle {
  name: string;
  code: string;
  /** Every file that went into it. */
  sources: string[];
}

export async function bundleRules(): Promise<RulesBundle> {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, target: 'es2022', minify: true, lib: { entry: ENTRY, formats: ['es'], fileName: 'rules' } },
  });
  const { output } = [result].flat()[0] as { output: { type: string; code: string; moduleIds: string[] }[] };
  const [chunk, ...others] = output;
  if (chunk?.type !== 'chunk' || others.length > 0) throw new Error('the rules must end up in a single file');
  return { name: nameOf(chunk.code), code: chunk.code, sources: chunk.moduleIds };
}
