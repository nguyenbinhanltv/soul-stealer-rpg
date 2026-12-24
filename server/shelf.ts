/**
 * The rules of this version of the game, and of those before it. Each is one file (dist/rules.js, made by
 * scripts/rules.ts) named after its own hash. They lie beside the database, so a new version finds what the old
 * ones have left and can still judge a run that began before the release.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Rules nobody has asked for in this time are thrown away. A page that is older has to be reloaded. */
const UNUSED = 7 * 24 * 3600_000;

export const nameOf = (code: string | Buffer) => createHash('sha256').update(code).digest('hex').slice(0, 16);
export const isRulesName = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{16}$/.test(value);

export class Shelf {
  /** The rules this server came with. Without them it gives out no tickets. */
  own: string | null = null;
  private readonly folder: string;

  /** Without a folder the rules last as long as the server. */
  constructor(folder?: string) {
    this.folder = folder ?? mkdtempSync(join(tmpdir(), 'rules-'));
    mkdirSync(this.folder, { recursive: true });
  }

  private pathOf(name: string): string {
    return join(this.folder, `${name}.mjs`);
  }

  put(code: string | Buffer): string {
    const name = nameOf(code);
    if (!this.find(name)) {
      // Another server may be doing the same, and nobody may ever see half a file.
      const draft = this.pathOf(`${name}.${process.pid}`);
      writeFileSync(draft, code);
      renameSync(draft, this.pathOf(name));
    }
    return name;
  }

  /** Path of the file, if it is there and still what its name says. */
  find(name: string): string | null {
    if (!isRulesName(name)) return null;
    const path = this.pathOf(name);
    try {
      return nameOf(readFileSync(path)) === name ? path : null;
    } catch {
      return null;
    }
  }

  /** Somebody begins a run with them. Returns whether they are here. */
  use(name: string, now: number): boolean {
    if (!this.find(name)) return false;
    utimesSync(this.pathOf(name), now / 1000, now / 1000);
    return true;
  }

  tidy(now: number): void {
    for (const file of readdirSync(this.folder)) {
      if (file.startsWith(`${this.own}.`)) continue;
      const path = join(this.folder, file);
      if (now - statSync(path).mtimeMs > UNUSED) rmSync(path, { force: true });
    }
  }
}
