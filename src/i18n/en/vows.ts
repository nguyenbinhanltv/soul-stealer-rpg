/** Tầng Kiếp: the sheet on which he swears one to three of the hard rules before he sets out in the Tower. */
import { area } from '../phrase';

export default area({
  about: 'The Tower with hard rules from the first floor on. Choose one, two or three.',
  shut: 'Opens once you have passed floor {floor}, with any class.',
  shutShort: 'pass floor {floor} first',
  open: 'hard rules',
  rules: { one: '1 rule', other: '{n} rules' },
  counts: 'It has leaderboards of its own, by class and number of rules, and does not count on the usual ones or for the season. Daily tasks, the book of souls and Ash count as ever.',
  none: 'With no rule chosen you enter the usual Tower.',
  boards: 'Its leaderboards',
});
