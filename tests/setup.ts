/** A page draws itself again when its words arrive. Tests that draw one find them here already. */
import { load, loadOpenWorld } from '../src/i18n';

await Promise.all([load('vi'), load('en'), loadOpenWorld('vi'), loadOpenWorld('en')]);
