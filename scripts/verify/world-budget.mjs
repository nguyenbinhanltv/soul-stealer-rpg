/** Gate samples at 1, 4, 20 and 30 players, including the long M4 runs. See docs/mmorpg/tarae-plan.md. */
export function battleBudget(level, participants, draws95, frame95, seconds) {
  const low = level === 'low';
  const budget = low ? 33.3 : 20;
  // Still scenery takes one draw for each kind. What is left under these numbers is for new things to see.
  const drawBudget = low ? 52 + Math.ceil(2.5 * participants) : 80 + 4 * participants;
  const withinDrawBudget = draws95 <= drawBudget;
  const withinBudget = withinDrawBudget && frame95 <= budget;
  // A short fight can catch extra passes. Frame pacing still requires five minutes of combat.
  const failed = !withinDrawBudget || (seconds >= 300 && !withinBudget);
  return { budget, drawBudget, withinDrawBudget, withinBudget, failed };
}
