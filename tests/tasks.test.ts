/** The page of the tasks of the day, and the line in the lobby that leads to it. */
import { act, createElement as h } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { TaskView } from '../src/world/tasks';
import { stage } from './world/stage';

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const day: TaskView = {
  tasks: [
    { kind: 'wins', goal: 10, done: 10 },
    { kind: 'lords', goal: 2, done: 1 },
    { kind: 'far', goal: 1, done: 1, paid: true },
  ],
  before: [{ kind: 'endings', goal: 2, done: 2 }],
  ends: 5 * 3600 + 119,
  left: 150,
  modes: ['tower', 'world', 'arena'],
  extras: ['runs', 'hunts', 'rift'],
};
const fetched: TaskView = { ...day, tasks: day.tasks.map((task) => ({ ...task, paid: task.done >= task.goal })), before: [], left: 110 };

/** A page over a server that gives these answers, one after the other. Nothing is one that never comes. */
async function open(what: 'page' | 'line' | 'recap' | 'week', ...answers: (TaskView | undefined)[]) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string, { method = 'GET' }: RequestInit = {}) => {
    asked.push(`${method} ${url}`);
    const json = answers.shift();
    if (!json) throw new TypeError('Failed to fetch');
    return { ok: true, json: async () => json };
  });
  const [{ load }, { Tasks }, { TasksLine }, { Week }] = await Promise.all([import('../src/i18n'), import('../src/ui/tasks/Tasks'), import('../src/ui/tasks/TasksLine'), import('../src/ui/parts/Journal')]);
  await Promise.all([load('en'), load('vi')]);
  const opened = vi.fn();
  const pages = {
    page: () => h(Tasks, { mode: 'tower' }),
    line: () => h(TasksLine, { open: opened }),
    recap: () => h(Week, { goals: false }),
    week: () => h(Week),
  };
  const page = await stage(pages[what]);
  // What a page fetches of itself takes longer than that the first time.
  const settle = () =>
    act(async () => {
      await new Promise((done) => setTimeout(done, 20));
      await vi.dynamicImportSettled();
    });
  await settle();
  const press = async (name: string) => {
    await page.press(name);
    await settle();
  };
  return { page, asked, press, opened };
}

it('shows how each task is done in every mode, what is left from yesterday and what the day still lets in', async () => {
  const { page } = await open('page', day);
  const [wins, lords, far] = page.each('LI').map((one) => page.text(one));
  expect(wins).toBe('Win fights20 ash10/10Infinite Towereach floor you clearOpen Worldevery 5 enemies you fell yourself · each stage of a dungeon · each stage of a huntArenaeach round you win');
  expect(page.text()).toContain('only matches found by searching count, and at most 3 against the same opponent within 24 hours');
  expect(lords).toContain('1/2');
  // Whoever held the gate without breaking it, or came late to it, gets nothing for this.
  expect(lords).toContain('each Quỷ Môn (Demon Gate) broken with a full share · each win over Thạch Vệ (Stone Guard) · each lord of a dungeon · each lord of a hunt');
  expect(far).toContain('Collected');
  expect(page.text()).toContain('New ones in 5 h 2 min');
  expect(page.text()).toContain('From yesterday: See it through');
  expect(page.text()).toContain('can still bring you 150 of 210 ash');
  await page.leave();
});

it('names only the modes that are open', async () => {
  const { page } = await open('page', { ...day, modes: ['world'] });
  expect(page.text(page.each('LI')[0])).not.toMatch(/Tower|Arena/);
  expect(page.text()).not.toContain('only matches');
  expect(page.text()).not.toContain('any mode');
  await page.leave();
});

it('names only the ways of the open world that are open', async () => {
  const { page } = await open('page', { ...day, tasks: [...day.tasks.slice(0, 2), { kind: 'endings', goal: 2, done: 0 }], extras: [] });
  expect(page.each('LI').map((one) => page.text(one).match(/Open World(.*)Arena/)![1])).toEqual([
    'every 5 enemies you fell yourself',
    'each Quỷ Môn (Demon Gate) broken with a full share · each win over Thạch Vệ (Stone Guard)',
    'each Quỷ Môn (Demon Gate) broken with a full share',
  ]);
  await page.leave();
});

it('fetches everything at once, and says when it did not come', async () => {
  const { page, asked, press } = await open('page', day, undefined, fetched);
  await press('Collect 40 ash');
  expect(page.text()).toContain('Nothing was collected. Try again.');
  await press('Collect 40 ash');
  expect(asked).toEqual(['GET /world/tasks', 'POST /world/tasks', 'POST /world/tasks']);
  expect(page.text()).not.toContain('Nothing was collected');
  expect(page.text()).not.toContain('From yesterday');
  expect(page.each('BUTTON')).toHaveLength(0);
  await page.leave();
});

it('offers nothing that does not fit into the day', async () => {
  const { page } = await open('page', { ...day, left: 12 });
  expect(page.each('BUTTON')).toHaveLength(0);
  expect(page.text()).toContain('What you have finished waits until tomorrow.');
  await page.leave();
});

it('asks again when nobody has answered', async () => {
  const { page, press } = await open('page', undefined, day);
  expect(page.each('LI')).toHaveLength(0);
  await press('Try again');
  expect(page.each('LI')).toHaveLength(3);
  await page.leave();
});

it('goes on asking when nobody answers at the end of the day, and says so meanwhile', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const next: TaskView = { ...day, tasks: day.tasks.map(({ kind, goal }) => ({ kind, goal, done: 0 })), before: [], ends: 86400 };
  const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
  const { page, asked, press } = await open('page', { ...day, ends: 60 }, undefined, undefined, undefined, next);
  await wait(61);
  expect(asked).toHaveLength(2);
  expect(page.text()).toContain('Server out of reach');
  expect(page.text()).not.toContain('New ones in');
  // What he had done stays there.
  expect(page.each('LI')).toHaveLength(3);
  await wait(10);
  expect(asked).toHaveLength(3);
  expect(page.text()).toContain('Server out of reach');
  await press('Try again');
  expect(asked).toHaveLength(4);
  await wait(40);
  expect(asked).toHaveLength(5);
  expect(page.text()).not.toContain('Server out of reach');
  expect(page.text()).toContain('New ones in 24 h 0 min');
  expect(page.text(page.each('LI')[0])).toContain('0/10');
  await wait(600);
  expect(asked).toHaveLength(5);
  await page.leave();
  vi.resetModules();
  const line = await open('line', { ...fetched, ends: 60 }, undefined, next);
  await wait(61);
  expect(line.page.text()).toBe('Tasks of the day 2/3');
  await wait(10);
  expect(line.page.text()).toBe('Tasks of the day 0/3');
  await line.page.leave();
});

it('is one line in the lobby, which is not there without an answer', async () => {
  const waits = await open('line', day);
  expect(waits.page.text()).toBe('40 ash to collect');
  await waits.press('40 ash to collect');
  expect(waits.opened).toHaveBeenCalledOnce();
  await waits.page.leave();
  vi.resetModules();
  const done = await open('line', fetched);
  expect(done.page.text()).toBe('Tasks of the day 2/3');
  await done.page.leave();
  vi.resetModules();
  const nobody = await open('line', undefined);
  expect(nobody.page.text()).toBe('');
  await nobody.page.leave();
});

it('leaves no goals of the week beside it, and keeps how the week went', async () => {
  const goals = /Weekly challenge|weekly seals|Personal parry goal/;
  const beside = await open('recap');
  expect(beside.page.text()).toContain('Weekly recap');
  expect(beside.page.text()).not.toMatch(goals);
  await beside.page.leave();
  vi.resetModules();
  const alone = await open('week');
  expect(alone.page.text()).toMatch(goals);
  await alone.page.leave();
});
