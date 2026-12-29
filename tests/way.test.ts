/** The pages and the way through them, without a picture: every mode goes by the same rules. */
import { beforeEach, describe, expect, it } from 'vitest';
import { groupAt, GROUPS, groupsIn, Way, type Book } from '../src/ui/hub/way';
import { towerBook } from '../src/ui/towerPages';

type Page = 'self' | 'power' | 'blades' | 'chart' | 'friends' | 'deeds' | 'help' | 'options' | 'stall';
const book: Book<Page> = {
  menu: ['help', 'options'],
  character: ['self', 'power'],
  arts: ['blades'],
  map: ['chart'],
  company: ['friends'],
  records: ['deeds'],
};

let way: Way<Page>;
const pages = () => way.trail.map(({ page }) => page);
beforeEach(() => {
  way = new Way(book);
});

describe('the groups', () => {
  it('always come in the same order, and a mode leaves out what it has no page for', () => {
    expect(GROUPS).toEqual(['character', 'arts', 'map', 'company', 'records', 'menu']);
    expect(groupsIn(book)).toEqual(GROUPS);
    expect(groupsIn({ menu: ['options'], company: [], character: ['self'] })).toEqual(['character', 'menu']);
    // He climbs the tower alone.
    expect(groupsIn(towerBook)).toEqual(['character', 'arts', 'map', 'records', 'menu']);
  });

  it('know where a page stands, also one that belongs to a place and was opened from another', () => {
    way.show('power');
    expect(groupAt(book, way.trail)).toBe('character');
    way.open('stall');
    expect(groupAt(book, way.trail)).toBe('character');
    way.open('chart');
    expect(groupAt(book, way.trail)).toBe('map');
    way.show('stall');
    expect(groupAt(book, way.trail)).toBeUndefined();
    expect(groupAt(book, [])).toBeUndefined();
  });

  it('follow one another round, whatever is open in them, and open on their first page', () => {
    way.show('power');
    const seen = GROUPS.map(() => {
      way.turn(1);
      return pages().join();
    });
    expect(seen).toEqual(['blades', 'chart', 'friends', 'deeds', 'help', 'self']);
    way.turn(-1);
    expect(pages()).toEqual(['help']);
    way.show('self');
    way.open('blades');
    way.open('stall');
    way.turn(-1);
    expect(pages()).toEqual(['self']);
  });

  it('are entered at either end from a page that is in none', () => {
    way.show('stall');
    way.turn(1);
    expect(pages()).toEqual(['self']);
    way.show('stall');
    way.turn(-1);
    expect(pages()).toEqual(['help']);
  });
});

describe('the way back', () => {
  it('goes one level at a time, and from the first page to the fight', () => {
    way.show('help');
    way.open('options');
    way.open('blades');
    way.back();
    expect(pages()).toEqual(['help', 'options']);
    way.back();
    expect(pages()).toEqual(['help']);
    way.back();
    expect(pages()).toEqual([]);
    way.back();
    expect(pages()).toEqual([]);
  });

  it('finds a page as it was left', () => {
    way.show('self');
    way.trail[0].top = 240;
    const first = way.trail[0];
    way.open('power');
    expect(way.trail[1].id).not.toBe(first.id);
    way.back();
    expect(way.trail).toEqual([first]);
    expect(way.trail[0].top).toBe(240);
  });

  it('leads straight to the fight from any depth, and from there to what was open last', () => {
    way.show('help');
    way.open('options');
    const left = way.trail;
    way.leave();
    expect(pages()).toEqual([]);
    way.again('self');
    expect(way.trail).toEqual(left);
    // A page that is opened anew starts anew.
    way.show('options');
    expect(way.trail[0].id).toBeGreaterThan(left[1].id);
  });

  it('starts on the page it is told if nothing was open yet', () => {
    way.again('self');
    expect(pages()).toEqual(['self']);
  });

  it('forgets what stood before him at a place', () => {
    way.show('chart');
    way.back();
    way.show('stall');
    way.leave();
    way.again('self');
    expect(pages()).toEqual(['chart']);
    way.open('stall');
    way.leave();
    way.again('self');
    expect(pages()).toEqual(['chart']);
  });

  it('tells nobody of a change when there was nothing to leave', () => {
    const before = way.trail;
    way.leave();
    expect(way.trail).toBe(before);
  });
});

it('opens a page on the tab he asked for, or on the one that the mode names', () => {
  way = new Way(book, (page) => (page === 'blades' ? 'worn' : undefined));
  way.show('blades');
  way.open('blades', 'all');
  way.open('chart');
  expect(way.trail.map(({ tab }) => tab)).toEqual(['worn', 'all', undefined]);
  way.enter('arts');
  expect(way.trail).toMatchObject([{ page: 'blades', tab: 'worn', top: 0 }]);
});
