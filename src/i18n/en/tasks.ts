/** The three tasks of a day. They are shown in the lobby, in the open world and in the arena, and what they bring is
 * written in the journal. The numbers in here come from src/world/tasks.ts. */
export default {
  title: 'Tasks of the day',
  about: 'Each can be done in any mode. Miss a day and you lose nothing.',
  fresh: 'New ones in {h} h {m} min',

  wins: 'Win fights',
  winsTower: 'each floor you clear',
  winsWorld: 'every {pack} enemies you fell yourself, or a stage of a dungeon or a hunt',
  winsArena: 'each round you win',
  endings: 'See it through',
  endingsTower: 'a run past floor 5',
  endingsWorld: 'a stage of a dungeon, a whole hunt, or Quỷ Môn (Demon Gate) held',
  endingsArena: 'a match fought to its end',
  lords: 'Beat the strong',
  lordsTower: 'each lord of a floor',
  lordsWorld: 'each lord of a dungeon or a hunt, Quỷ Môn (Demon Gate) or Thạch Vệ (Stone Guard)',
  lordsArena: 'each match you win',
  far: 'In one go',
  farTower: 'a run past floor 10',
  farWorld: 'a whole dungeon, or a whole hunt',
  farArena: 'a match won without losing a round',
  matches: 'In the arena only matches found by searching count, and at most {n} against the same opponent within {hours} hours.',

  count: '{done}/{goal}',
  worth: '{ash} ash',
  taken: 'Collected',
  take: 'Collect {ash} ash',
  taking: 'Collecting',
  waits: '{ash} ash to collect',
  yesterday: 'From yesterday: {task}',
  room: 'Today the Tower, the arena and these tasks can still bring you {left} of {most} ash.',
  full: 'Today has no room for more ash. What you have finished waits until tomorrow.',
  refused: 'Nothing was collected. Try again.',

  paid: 'Task of the day: {task} · +{ash} ash',
} as const;
