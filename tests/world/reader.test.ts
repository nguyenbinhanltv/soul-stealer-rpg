import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { beforeAll, expect, it, vi } from 'vitest';
import { load, speakers } from '../../src/i18n';
import { kept, reader } from '../../src/ui/words';
import { WorldCommunity } from '../../src/ui/WorldCommunity';
import { freshHero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import { newFriends, type Guild, type HallView } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { firstLook } from '../../src/world/pages';
import type { Frame, Pose } from '../../src/world/protocol';
import { say, textOf, thing } from '../../src/world/say';

vi.mock('../../src/ui/hooks', async (original) => ({ ...(await original<object>()), useMediaQuery: () => false }));
beforeAll(async () => void (await Promise.all([load('vi'), load('en')])));
function hero(calling: Calling = 'sword') {
  const o = freshHero('An', calling);
  unlock(o, [...features], 0);
  return o;
}
/** Everything in it is part of somebody's name or of the way pages are written. */
const odd = { id: 'x', name: 'Kiếm tu {who} <b>Nhật kiếm</b> · Lướt' };
const invited = say('dealings.invited', { who: odd, target: { id: 'y', name: 'Lan' } });

it('says a line in the language of whoever reads it, and leaves every name as it was given', () => {
  expect(reader(speakers.vi, hero())(invited)).toBe(odd.name + ' mời Lan');
  expect(reader(speakers.en, hero('fist'))(invited)).toBe(odd.name + ' invited Lan');
  expect(reader(speakers.en, hero())([invited, say('receipts.jobPinned')])).toMatch(/^Kiếm tu .* invited Lan · /);
});
it('takes the words of the class for what each class calls by another name', () => {
  const opened = say('receipts.opened', { what: thing('sun'), ash: 60 });
  const said = (['sword', 'fist', 'seal'] as const).map((c) => reader(speakers.vi, hero(c))(opened));
  expect(said[0]).toBe(textOf(opened));
  expect(new Set(said).size).toBe(3);
  // While the callings are closed there is one name for all.
  const before = freshHero('An', 'fist');
  expect(reader(speakers.vi, before)(opened)).toBe(said[0]);
});
it('goes by the sentence where a release knows a line that this page does not', () => {
  const later = [{ code: 'receipts.later', params: {} }];
  expect(kept('Câu của bản sau', later)).toBe('Câu của bản sau');
  expect(kept('Câu cũ', undefined)).toBe('Câu cũ');
  expect(kept('Câu cũ', JSON.parse(JSON.stringify([invited])))).toEqual([invited]);
});
it('shows the book of a guild from the data, an older line as it stands, and every name escaped', () => {
  const o = hero();
  o.linked = true;
  const s = (o.journey!.friends = newFriends());
  s.guild = { id: 'g', rank: 1, since: 0, crest: 0 } as typeof s.guild;
  const guild = {
    ...{ id: 'g', name: 'Hội Trúc', crest: 0, owner: 'x', active: 0, requests: [], invited: [], message: 0, points: 0, stage: 0, flags: 0 },
    members: [{ ...odd, rank: 3, since: 0, points: 0 }, { id: 'a', name: 'An', rank: 1, since: 0, points: 0 }],
    log: ['2026-12-30 · ' + textOf(invited), '2026-12-29 · Kiếm tu gia nhập'],
  } as Guild;
  const hall = {
    ...{ at: 0, directory: [], guildPage: { page: 0, pages: 1, total: 0 }, near: [], staff: false, look: firstLook },
    ...{ guild, told: [[invited], null] },
  } as HallView;
  const nothing = () => {};
  const page = html(
    h(WorldCommunity, {
      ...{ hero: o, hall, send: nothing, track: nothing, open: nothing, busy: false },
      self: { id: 'a', name: 'An', x: 0, z: 78 } as unknown as Pose,
      frame: { tick: 600, area: 'shore', camps: [], combat: false, dead: 0 } as unknown as Frame,
    }),
  );
  expect(page).toContain('<p>2026-12-30 · Kiếm tu {who} &lt;b&gt;Nhật kiếm&lt;/b&gt; · Lướt mời Lan</p>');
  // Whoever joined was called that. It is no word for a class.
  expect(page).toContain('<p>2026-12-29 · Kiếm tu gia nhập</p>');
  expect(page).not.toContain('<b>Nhật');
});
