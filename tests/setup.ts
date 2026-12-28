/** A page waits for its words before it draws. Tests that draw one find them here already. */
import { load } from '../src/i18n';

await Promise.all([load('vi'), load('en')]);
