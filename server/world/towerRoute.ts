import { readProfile } from '../../src/tower/profile';
import type { Reader } from '../receipt';
import type { WorldGame } from './game';
import type { WorldStore } from './store';
import { importTower, saveChoices, saveTower, undoImport, type TowerView } from './tower';

/** Bytes. The fullest profile that an account can hold takes a third of it (tests/world/tower.test.ts). */
export const longestOrder = 65536;
type Door = { store: WorldStore; game: WorldGame; receipts: Reader };
type Answer = [body: object, status?: number];
type Done = { stale: boolean; view: TowerView; brought?: { wave: number; ash: number } };

const isId = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value);
const isVersion = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
/** The builds that a page leaves out are gone, so it has to have said something about them. */
const whole = (value: any) => Array.isArray(value?.builds) && Array.isArray(value?.school?.presets);

/** What a page gets when it asks for the Tower of its account, or orders something about it. Every answer holds the whole
 * state afterwards. If somebody else was quicker nothing has been written, and `stale` says so. `brought` tells what a run
 * has just come to. */
export async function answerTower({ store, game, receipts }: Door, token: string, order?: unknown): Promise<Answer> {
  const { action, version, profile, id, choices, now, receipt } = (order ?? {}) as Record<string, unknown>;
  // The page keeps the run and asks the board for another receipt later on.
  if (action === 'receipt' && receipts.stranger(receipt)) return [{ error: 'Chưa nhận được phiếu này. Hãy thử lại sau.' }, 503];
  const done = await carryOut();
  if (done === null) return [{}, 400];
  if (!done) return [{ error: 'Phiên đã hết hạn. Hãy tải lại trang.' }, 401];
  const { stale, view, brought } = done;
  return stale ? [{ stale, ...view }, 409] : [{ ...view, ...(brought && { brought }) }];

  /** Null for an order that makes no sense. */
  async function carryOut(): Promise<Done | null | undefined> {
    if (!token) return;
    if (order === undefined) return store.towerOf(token);
    if (action === 'settings')
      return typeof now === 'number' ? store.towerOf(token, (db, me) => saveChoices(db, me, choices, now)) : null;
    if (action === 'receipt') {
      const done = await store.redeemRun(token, receipts.open(receipt));
      if (done?.paid) game.apply(done.paid);
      return done;
    }
    if (!isVersion(version)) return null;
    if (action === 'undo') return isId(id) ? store.towerOf(token, (db, me) => undoImport(db, me, id, version)) : null;
    if (!whole(profile)) return null;
    const sent = readProfile(profile);
    if (action === 'save') return store.towerOf(token, (db, me) => saveTower(db, me, version, sent));
    if (action === 'import' && isId(id)) return store.towerOf(token, (db, me) => importTower(db, me, id, version, sent));
    return null;
  }
}
