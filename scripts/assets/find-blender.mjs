// Locates a working Blender. Prints its path, or exits 1 when there is none.
// Order: $BLENDER_BIN, then PATH, then the usual macOS install folders.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function findBlender() {
  const candidates = [
    process.env.BLENDER_BIN,
    ...(process.env.PATH ?? '').split(delimiter).map((dir) => join(dir, 'blender')),
    '/Applications/Blender.app/Contents/MacOS/Blender',
    join(homedir(), 'Applications/Blender.app/Contents/MacOS/Blender'),
  ];
  for (const bin of candidates) {
    if (!bin || !existsSync(bin)) continue;
    try {
      const version = execFileSync(bin, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const match = /^Blender (\d+)\.(\d+)\.(\d+)/m.exec(version);
      if (match) return { bin, version: match[0].slice('Blender '.length), major: Number(match[1]) };
    } catch {
      // Present but not runnable: try the next candidate.
    }
  }
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const found = findBlender();
  if (!found) process.exit(1);
  console.log(found.bin);
}
