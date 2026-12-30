/** Playing for a place in the arena: where somebody stands, what a match has changed, and the boards. Behind the switch
 * 'ranked'. The numbers in here come from src/world/ranks.ts. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  // The titles, the lowest first. All of them are water on its way up.
  rain: 'Raindrop',
  brook: 'Brook',
  river: 'River',
  falls: 'Waterfall',
  sea: 'Open Sea',
  clouds: 'High Cloud',

  // Before a match
  kind: 'What the match counts for',
  plain: 'Unranked',
  ranked: 'Ranked',
  seek: 'Find a ranked match',
  searching: 'Searching for a ranked match',
  rating: 'Rating',
  ratingAs: '{calling} rating',
  matches: 'Ranked matches',
  untitled: 'No title yet',
  former: '{title}, from the last season',
  early: {
    one: 'The next match still counts double. After {all} matches you get your title.',
    other: 'The next {n} matches count double. After {all} matches you get your title.',
  },
  ahead: { one: '{n} point to {title}', other: '{n} points to {title}' },
  top: 'You hold the highest title.',
  trial: 'This is a trial. Everybody starts again at {first} when the first arena season begins.',
  season: 'Arena season {n}, until {date}',
  over: 'Arena season {n} has ended',
  closed: 'No arena season is running, so there are no ranked matches.',
  needs: 'Ranked matches need {xp} cultivation. You have {n}.',
  reading: 'Looking up your rating',
  rests: 'You left a ranked match. You can search again in {time}.',

  rules: 'How it counts',
  ruleMight: `Best of three rounds, with your own ${names.power}. The stronger fighter gains less by winning and loses more.`,
  ruleTwice: 'Only {n} matches with the same opponent count within 24 hours.',
  ruleAsh: '{won} ash for a win, {drawn} for a draw, {lost} for a loss. Together with the Tower you can earn up to {most} a day.',
  ruleLeave: {
    one: 'If you leave, or do nothing in the whole first round, you lose the match and wait {n} minute for the next one.',
    other: 'If you leave, or do nothing in the whole first round, you lose the match and wait {n} minutes for the next one.',
  },
  rulePublic: 'Everybody can see your name and rating on the board.',
  leaving: { one: 'If you leave, you cannot search for a ranked match for {n} minute.', other: 'If you leave, you cannot search for a ranked match for {n} minutes.' },
  stay: 'Stay',
  found: 'Ranked match. It begins by itself.',

  // After it
  kindOf: `${names.arena}, ranked`,
  writing: 'Your rating is being updated',
  change: '{from} → {to}',
  twice: 'Counted double',
  ashWon: '+{n} ash',
  bareFull: 'No ash, because you already have all you can earn today.',
  bareShort: 'No ash, because no round was fought to its end.',
  bareLeft: 'No ash, because you left.',
  whyYouIdle: 'You did nothing in the first round. That counts as leaving.',
  whyTheyIdle: '{name} did nothing in the first round. That counts as leaving.',
  now: 'Your title: {title}.',
  again: 'A rematch is unranked.',
  unrated: 'Your rating stays the same.',
  whyOften: 'You two have already played {n} ranked matches within 24 hours.',
  whySame: 'Both fighters are played by one person.',
  whyUnlinked: 'One of you no longer has an account.',
  whyClosed: 'The arena season had ended.',

  // The boards
  all: 'All classes',
  results: 'Won–drawn–lost',
  resultsShort: 'W–D–L',
  empty: 'Nobody is on this board yet.',
  notYou: 'You are not on this board yet.',
  before: 'Places {from} to {to}',
  mine: 'Show my place',
});
