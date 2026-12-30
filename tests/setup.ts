/** A page draws itself again when its words arrive. Tests that draw one find them here already. */
import { expect, vi } from 'vitest';
import { load, loadOpenWorld, speak } from '../src/i18n';

await Promise.all([load('vi'), load('en'), loadOpenWorld('vi'), loadOpenWorld('en')]);

// Unless a test chooses a language itself, the open world is read in Vietnamese and the Tower in English.
if (/[\\/]tests[\\/]world[\\/]/.test(expect.getState().testPath ?? '')) {
  // Most tests bring a page of their own, which is not there yet.
  vi.stubGlobal('document', { documentElement: {} });
  await speak('vi');
  vi.unstubAllGlobals();
}
