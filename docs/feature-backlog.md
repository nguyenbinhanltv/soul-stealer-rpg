# Feature backlog

What was added after the first release, newest first, and what may come next.

## Done

### 2026-12-23: Kiếm Luân, the blade wheel

- Fervor above one half can turn the whole fan into a wheel around the ronin (R, L or the Wheel button). It cuts everyone in reach, draws light enemies in and shatters bolts. He can still move, dash and slash.
- It burns fervor; souls devoured meanwhile keep it turning, for seven seconds at most. Pressing R or E lets the blades go, each at prey of its own, and the usual recall and cleave follow.
- New: ground circle and spray, ribbons along the edges, three sounds, a prompt over the fan, a notch on the fervor bar, a touch button, a wider camera while it turns.
- Rules in `src/game/wheel.ts`, numbers in `WHEEL` (`src/game/config.ts`), light in `src/render/vfx/wheel.ts`, tests in `tests/wheel.test.ts`.
- Balance over 120 bot runs: zones 1, 2 and 3 are won in 99, 87 and 55 % (before: 98, 77 and 50 %). The wheel deals 19 % of all damage.

## Ideas

- A signature attack for the boss of each season
- Elite enemies with traits of their own
- A perfect dodge that slows time for a moment
- A choice of one blessing out of three between waves
- A richer devouring effect when many souls arrive at once
- A passage from one season to the next instead of a plain fade
