# The whole leaderboard

Plan of 25 December 2026. The board has been live since 23 December ([endless-plan.md](endless-plan.md), part 2). This is what it lacked, what was built, and what was not. All five steps at the end are built and checked; they go live with the next push to `main` that contains them.

## What is there

Two boards, all time and this week, with one line per player, his best. A ticket per run, limits on what a run can have come to, limits per address, names, an administration script, two containers in one pod with a volume, and tests for all of it.

## What was missing

| | Before | Matters because |
|---|---|---|
| 1 | The browser says how far the run went, and the server can only ask whether that is possible | anyone with patience can be first |
| 2 | 50 places. Whoever is 51st sees his own line and nobody near it | most players are not in the first 50, and the one just ahead is who they want to beat |
| 3 | A week is deleted on Monday | winning a week leaves no trace |
| 4 | A line is a name and four numbers | nobody can see how the best did it |
| 5 | The key is in one browser. A new phone means a new player, and there is no way to take a line back | no accounts must not mean no control |
| 6 | A result that cannot be sent is lost with the page, and the board is gone for some seconds in every release, several times a day | it is most likely to hit those who play most |
| 7 | The disk of one node holds the only copy | losing the node loses the board |

## Part 1: the replay check

The simulation is deterministic: same rules, same seed, same input, same run. So the browser sends its input, and the server plays the run again and counts what **it** comes to.

**Its own maths.** V8 and JavaScriptCore were compared over 200 000 values each: `sin`, `cos`, `atan2`, `asin`, `acos`, `exp` and whole powers all differ in the last digit, and one digit is enough for two runs to part. Only `+ - * /`, `sqrt` and rounding are the same everywhere. `src/game/exact.ts` builds the others from these. Every file of `src/game` that does maths begins with `import { Math } from './exact'`, so the code keeps its shape. A test reads the sources and fails if a file uses the browser's own functions or `**`.

**Nothing left over from before.** The page keeps one simulation for the title, the book and every run, the server starts a fresh one. Two rules went by the absolute `id` of something, which goes on counting from run to run. They now go by its number within the run.

**The tape** (`src/game/tape.ts`) is what `Sim.step` was given: the stick in steps of 1/99, the keys as bits, how many ticks they stayed that way, and any change of season by hand. The stick is rounded *before* the simulation gets it, so that both play the same. (99 because 70/99 is 1/√2 to four digits: a diagonal loses nothing.) The browser compresses it. The debug shortcuts spoil a tape, and such a run is not for the board.

**Seeds come from the board.** The seed of a run is the first 32 bits of its ticket. Nobody can bring a seed of his own, or hand in the tape of someone else. This means that the ticket has to be there *before* the run, so the page fetches the next one in advance: on the title, and again as soon as one has been used. Without a ticket the run is played as always, and the end screen says that the board could not be reached.

**Which rules?** They change several times a day, and a tape is only worth something with the rules it was played by.

```
pnpm build ──> dist/static/*.js   the game, knows its RULES = a1b2…
          └──> dist/rules.js      src/game/replay.ts in one file; a1b2… is its hash

board starts ──> copies its rules.js to /data/rules/a1b2….mjs, beside those of the versions before it
```

- A page asks for a ticket with the hash of its rules. The ticket remembers it.
- The server replays the run with exactly these rules, from the shelf. So a run that began before a release counts after it, by the rules it was played with.
- Rules that nobody has asked for in a week leave the shelf. A page older than that gets no ticket. It says so on the title, *before* the run, and offers to reload.
- A shelf can only be filled by the server itself. A file is loaded only if its content still has the hash in its name.
- Tickets given out before this release have no rules. Their runs are believed as before, by the limits alone, and marked as not replayed. The last of them expires a day after the release.

**On the server.** `POST /api/scores` checks ticket, name and limits, writes claim and tape down, and answers at once: `checking`. A worker thread replays one run at a time, the shortest first, at low priority, with limits on memory, time and ticks. The page asks again until the place is there. The queue is the database itself, so a restart in the middle of a release loses nothing.

A run is replayed only if it would count: whoever stays below his own best gets his place without it.

If the replay comes to anything other than the claim, the run is refused, a line goes to the log, and the tape is kept for a week: `admin.ts doubts`. A tape from an honest browser there would be a bug in part 1.

**What it costs.** Measured on 25 December 2026 with eight runs of 12 to 24 minutes (waves 21 to 34, 50 to 99 KB each as they are sent), on a computer that was busy with other work. The server ran as in production, with 64 MB for its own heap.

| | |
|---|---|
| Replaying a run of 24 minutes | 2 to 4 seconds; 36 at worst with the processor held back on purpose |
| Memory | 105 MB at rest, 156 at most while replaying. The container has 192 |
| Others who ask meanwhile | half of them wait 2 ms, 99 of 100 at most 53 ms, about as long as at rest |

The thread has 32 MB for its heap. With 64 the server came to 183 MB, too close to its limit, and it was no faster. How long the node of the cluster takes is only known after the release; if it is too slow, runs wait longer for their place, and nothing else suffers.

**What it does not do.** It proves that the run is possible and was played by the rules on a pond nobody could choose. It does not prove that a person played it. A program that plays well still gets in, and it need not even play in real time: a ticket lasts a day, and in that day it can try the same pond as often as it likes.

## Part 2: a board one can walk about in

- **Pages of 50**, from any place, forwards and backwards, and *My place*, which opens the page around the player.
- **Past weeks**, kept for a year, one step at a time from this week back.
- **A line opens** and shows the run: when, in which season, how many it felled, the bosses, the blades with their tiers, the blessings. All of it comes out of the replay, not from the browser.
- **After a fall**: the place, and who stands next ahead with how far he came.

## Part 3: the player's own line

There are still no accounts, no addresses and no cookies. A player is a random key in his browser, of which the server knows the SHA-256.

- **Name**: can be changed from the board at any time, not only after a run.
- **Another device**: the first one shows a code of eight letters, good for ten minutes and one use. The second one enters it, and from then on both play for the same line; if both had one, the better run of each board stays. The key itself never leaves a browser: the server notes that the second key stands for the first player.
- **Leave the board**: removes every line, link and ticket of the player at once. The copies of part 4 forget him within a month, and the page says so.

## Part 4: nothing gets lost

- **In the browser.** Sending is tried again for a minute by itself. A run that still could not be handed in stays in the browser and is sent on the next visit, for as long as its ticket lasts.
- **On the volume.** One copy of the database per day, seven of them. Against mistakes and damage, not against losing the disk.
- **Off the node.** `GET /api/export` gives out what the board shows anyway, one line of JSON for each entry. A scheduled GitHub workflow (`board-copy.yml`) fetches it every night and keeps it for 30 days as an artifact of this repository, which anyone with a GitHub account can download. If the board does not answer it fails, which GitHub reports by mail. It needs no secret. Whether Cloudflare lets GitHub's computers through is only known after the release.
- **Back again.** `admin.ts restore <file>` takes such an export, or a copy of the database, and adds it to what is there: [DEPLOYMENT.md](DEPLOYMENT.md).

An export must still know whose line is whose, or nobody would get his own back. It carries, for each player, the SHA-256 of his stored id together with a number that the server makes up for that one export. Whoever asks cannot choose the number, so two exports cannot be matched to follow someone from name to name. After a restore the server recognises a player the next time he shows up.

## Data

Added to what is there, never changed, because during a release the old server and the new one share the file for a moment.

| Table | |
|---|---|
| `runs` | new column `rules`, empty for tickets from before |
| `bests` | new columns `proven`, the points the replay came to, and `details`, what the replay saw, as JSON. A line counts as replayed only while `proven` equals `points`, so one that an older server overwrites cannot pass for it |
| `trials` | claims that wait for their replay, with the tape, and refused ones for a week |
| `links` | which key stands for which other player |
| `passes` | codes for another device |
| `salts` | the numbers of the exports that were restored |

`span` in `bests` stays `all` or the Monday of a week. Old weeks are simply no longer deleted, until they are a year old.

## Interface

| Request | Answer |
|---|---|
| `POST /api/runs` `{rules}` | a ticket, or `409 rules` if these are not on the shelf |
| `POST /api/scores` `{run, name, wave, points, kills, time, tape}` | `checking`, or `placed` with both places and who is next ahead |
| `GET /api/runs/<ticket>` | the same, for the one who handed it in |
| `GET /api/scores?span=all\|week\|<monday>&from=<place>\|me` | 50 places, how many there are, the player's own line, and the weeks before and after |
| `POST /api/name` `{name}` | the new name |
| `POST /api/passes` | a code for another device |
| `POST /api/links` `{code}` | the name this device now plays under |
| `DELETE /api/player` | he is off the board |
| `GET /api/export` | everything the boards show, for the nightly copy |
| `GET /api/healthz` | whether the store can be read, its rules, and how many runs wait |

A tape may take 1 MB on the way, which is about two hours of a restless thumb. Everything else stays at 2 KB.

## Abuse

| | |
|---|---|
| Made-up scores | the replay |
| Someone else's tape | another ticket has another seed |
| Easier rules from an old version | only what is on the shelf, a week at most, and for anybody but the swordsman only what the server came with |
| Keeping the server busy | per address 30 results in 10 minutes; at most 3 waiting per player and 32 MB in all; three hours of play per run; short runs first; one thread, low priority, three minutes |
| A tape that unpacks without end | a limit on what it may unpack to, in the worker |
| Guessing a code | 31⁸ codes, ten minutes, ten tries per address |

## Left out, and why

| | |
|---|---|
| Watching a run | a tape can only be shown by the version it was played with, and with several releases a day nearly every one would be out of date within hours. Worth doing once the rules hold still for weeks. Everything it needs is there then: `tape.ts` reads what it writes |
| One seed a day for everybody | a different game, with a board of its own. Seeds from the board make it possible later |
| Boards per season | the season is only where a run starts; it passes through all three |
| Names that belong to one player | without accounts, the first to take one would block it for ever |

## Tests

- `tests/exact.test.ts`: the functions against the built-in ones, their values against a fixed list, and no other maths in `src/game`.
- `tests/tape.test.ts`: what the tape gives back; whole bot runs, on a simulation that has been used before, replayed on a fresh one, in the bundle the server uses.
- `tests/board.test.ts`: everything the server promises, among it a database of the old kind that keeps its lines, two versions of the rules, a restart with a run in the queue, two servers on one file, and restoring an export.
- `tests/ladder.test.ts`: the browser's side against a real server that goes away and comes back.
- `scripts/verify/web.mjs --part ladder`: a real run in Chromium, replayed by the board, and every screen.
- `scripts/verify/http.mjs --score`: CI plays ten seconds against both containers, and compares the rules of the page with those of the board.
- By hand on 25 December 2026: eight tapes of 21 to 37 waves gave the same result in WebKit 27.2, Chromium 161, Node 25.9 and the JavaScriptCore of macOS. Firefox and real phones were not at hand. If one of them should differ after all, its runs are refused, and `admin.ts doubts` shows it.

## Order

All built.

1. Maths, ids, tape, replay, and the bundle of rules.
2. Store and migration, the judge, the API.
3. The browser's side, then the screens.
4. Copies, export, workflow, delivery files.
5. Measurements, checks, documents.

Nothing of this goes live until somebody pushes it to `main`. Rolling back to the version before is safe: it does not know the new tables and columns, and leaves them alone. Only the past weeks go, because it keeps nothing but the current one.
