# Sandbox and phone playtest

Choose the sword icon at the top right of the title to open **Sandbox**. Pick a season and wave, then tap **Practice**. The same starting choices use seed 321. Every fifth wave starts with a boss. The standard pair is available even with no duel marks. An optional tier V blade is added to that pair.

Sandbox skips leaderboard tickets, submissions, personal records and book progress. Restart repeats the chosen setup. Return to the title and select **Infinite Tower** for normal play. The game does not send playtest results anywhere.

## Four Crafts of the Soul

For a regular ranked run, choose **Infinite Tower → Enter the Tower** without vows. The workshops alternate with the pond on floors 6–10, 16–20, 26–30 and 36–40 of each 45-floor cycle. The ticket determines their order. A verified score counts on the regular board and the calling board. Signed-in fighters earn 3 Ash per cleared floor within the shared daily limit of 210.

For practice, choose **Practise Four Crafts** or open **Sandbox → Four Crafts of the Soul**. Pick the paper workshop, floor 2, Summer, seed `321`. Watch the demonstration, then choose **Practise a scene**. When the ink line locks, step on the leaf on the near left and walk through the white gap. Floor 5 starts the boss fight.

The four story marks belong to this browser. Previous local Four Crafts saves can still be continued from practice. Practice, demonstrations and those legacy saves cannot submit a score or claim Ash. Existing pond recordings follow their original route. Daily and sworn runs keep the pond route.

See the [Vietnamese field guide](tower/tu-nghe-tran-hon.md) and [test results and captures](tower/kiem-thu-tu-nghe.md). The checks `node scripts/verify/workshop-runs.mjs` and `node scripts/verify/workshops.mjs` cover the new encounters. Build first for the browser check. The existing `node scripts/verify/practice.mjs` covers the regular Sandbox.

## Second roadmap

- **Settings → Fight** offers **Precision inputs** for taps up to 200 ms old and dash direction at press time. Enable **Frame the target** and move toward a HUD edge to check framing. Test keyboard, touch and gamepad separately.
- **Picture** offers **Cache static shadows** and **Ice detail lookup** on Medium and Low. Both start off. A stationary light allows reuse of static depth. The ice lookup changes the placement of fine cracks. Compare Winter and a boss flood on the same device. Leave both off for a reference capture.
- **Sandbox → Loadout library** holds twelve named blade, bond and formation combinations. Best kills and parries span all practice setups sharing that build. Replacing a name resets its counters.
- **Sandbox → Start Boss Rush** uses fixed duel blades and seeds. Ten gates share one life. A win heals up to 20% of maximum health. Restart returns to the first gate. The best total and flawless seal stay separate from duel unlocks and the board.
- After a recorded normal or daily defeat, choose **Rewind** for 3, 5 or 10 seconds. Short runs clamp to the first tick. Resume from pause. Restart rehearses the same moment. Returning to the title releases the recording used for practice.
- **Title → Settings** shows **Kiếm Phổ** for normal and daily runs lasting at least one second. Set a personal parry target and compare against the previous Monday-to-Sunday UTC week. Blade preference counts damaging hits. Older saves retain challenge progress but lack historical counters.
- **Local profile** exports V2. Settings, records, library, weekly stats, mastery, recent recordings and a compatible offline checkpoint can travel. Importing replaces included sections only. Incompatible checkpoints are skipped and earlier V1 files still work. Leaderboard credentials stay on the original device.
- After building, run `node scripts/verify/journal.mjs`, `node scripts/verify/rehearsal.mjs` and `node scripts/verify/rush.mjs` with Chromium installed. The rush test injects victories at the verdict boundary, then checks a real defeat. These checks use a local board.

## Device checks

1. On a real phone record browser, device, orientation, quality and adaptive setting. Use the same setup throughout each comparison. For a fixed-resolution comparison turn off adaptive quality and keep the quality tier fixed.
2. Start with Spring, wave 3, no extra blade and Invincible. Hold movement while tapping dash, slash and volley. Rotate once, background the tab, return and resume. Check that no touch remains held.
3. Play for 90 seconds, pause and record the frame readout. Repeat three times, then repeat with a boss at wave 5. Repeat after ten minutes to check thermal effects. The first 100 intervals are needed for the 1% low. The sample holds the latest 3,600 active frame intervals. P99 is the nearest-rank 99th percentile. The 1% low is 1000 divided by the mean of the slowest 1% of intervals, rounded up to a whole number of intervals. Pauses and waits for assets interrupt sampling.
4. Turn on **Settings → Picture → Ink accents**. Check the second line along the sword and the folded crests on elite enemies. Check that hostile warnings remain readable on snow, and turn the option off to compare.
5. At a comfortable level, repeat the same fight with **Sound → Listening on** set to Original, Phone and Headphones. Compare warning clarity, bass, harshness and distortion on speakers and headphones. The profiles leave the master limiter and music intact.

## Human difficulty checks

With **Normal** damage, play three fresh attempts each at waves 1, 3 and 5. Note hits, survival time, unclear warnings, missed inputs and how hard the fight felt from 1 to 5. Starting at a later wave skips earlier upgrades. For progression balance also play uninterrupted normal runs. Compare first-time and returning players separately. Do not infer human difficulty from the bot suite.

| Device and browser | Setup | FPS / 1% low / p99 ms | Hits / seconds | Difficulty 1–5 | Control and sound notes |
|---|---|---|---|---|---|
| | | | | | |

## Automated checks

Run `pnpm build` and `node scripts/verify/practice.mjs` with Playwright Chromium installed, or set CHROMIUM to its executable. The script uses an in-memory leaderboard and a touch viewport, opens Sandbox, switches orientation, checks both EQ profiles and an elite crest, dashes, pauses, restarts, exits and verifies disposal. Its measurements describe emulation only.

### Export and regression checks

In Sandbox choose Frame time for ordinary samples or GPU timing for the asynchronous timer diagnostics (estimated from cumulative medians, without a pixel readback). Pause and choose Export JSON. The interval ring retains the last 3,600 active intervals. Discarded simulation time is reported in tick equivalents for the whole practice. GPU times can be null while warming up or without timer query support. Startup timestamps are relative to navigation and overlap. GLB parse durations include asynchronous image work.

Run HK_REGRESSION=check node scripts/verify/profile.mjs dist artifacts/verify visual for three High slash poses, a winter encounter and a WebGL reset. The CI comparison checks downscaled RGB means and local outliers. Review full PNGs separately before adopting any newly recorded reference.

Shadow cells (Medium / Low) retain the original colour index. For the stone batch a second index range skips cells outside the key light. At tick 32 the test branch drew 429,223 shadow triangles vs 437,352 with the same 29 shadow calls. The measured reduction is 1.86% across all casters, well below the aspirational 15% target. High uses the full original range.

In Sandbox, tap slash once in the 280 ms window. Timing feedback estimates contact from the preceding threat prediction. Contacts count actual parry events and can outnumber presses. Settings on the title has local backup and restore. Only the listed progression sections travel with this file.

### Fight options

In Sandbox try Dash direction → When pressed. During cooldown tap dash, then turn the stick. Compare against When moving. This debug flag resets for each normal run. Settings → Fight has opt-in target framing, warning patterns and independent impact strength and slow finish under the heavy hit master switch. Rings follow the parry prediction while dots mark other area attacks and diagonal strokes mark the remaining attacks. The pattern appears only while the enemy is threatening the player. During multi-tick catch-up, effect cues preserve tick order with at most 32 ms extra delay.

### Run journal

Open Settings on the title. The journal keeps ten summaries of normal or daily runs. Open a row to review damage, equipment and defeat details. The latest compatible recordings support playback, quarter speed, a timeline and a shortcut to five seconds before the end. Backward seeks rebuild the simulation from its initial checkpoint, in 5 ms work slices. Replays never request a leaderboard ticket or submit progress. Older rules and storage limits can make individual rows summary-only. Mastery seals are cosmetic. Replay history and mastery are stored locally, separately from portable settings and records.

Run `node scripts/verify/journal.mjs` against a built dist to exercise the controls and verify that replay cannot add another result.

### Warden drills and builds

In Sandbox select Cleave, Leap or Barrage to go straight to the wave 5 Warden. The normal choice of attack is replaced for the drill. A response is the first dash or slash within 1.5 s of a windup, excluding held slash. Confirmed parry contacts are separate. Selecting a different wave returns the boss to normal. Save build stores your extra blade, starting formation and paired blessings locally. The codex previews their effects. A relic description shows the potential of the chosen blade, not a guaranteed unlock.

Settings → Picture → Ink finish adds a tapered stroke and a half-second wash to the last cut. The setting defaults off, respects reduced motion, and requires flashes to be enabled.

### Offline checkpoints and weekly seals

Title → Settings → Offline journey starts an unranked session. A checkpoint is written at wave entry and on pause. Continue restores input in short slices and opens paused. Each save is restricted to its original rules version, 216,000 ticks and 750,000 tape bytes. A new offline run replaces the previous checkpoint. Death clears it. Checkpoints never feed the leaderboard. Game files still need to be available when opening the site.

The same panel displays one of four weekly personal objectives, a UTC attendance strip and streak. End a normal run or daily trial of at least a second to register. Practice, replay, offline runs and duels are excluded. Local storage is the only authority for these cosmetic rewards. Mastery silks in Picture tint the flying blades’ ribbons according to each unlocked mastery rank.

Use `node scripts/verify/journal.mjs` after building. It also saves a moving player, reloads, restores the checkpoint and checks the exact position, seed, tick and unchanged history count.

## Third roadmap

- Under Fight, turn on Threat radar. Queue a dash and reverse direction during cooldown with precise input on. Hold slash when switching formation. Review the input timeline in the Sandbox export.
- Picture keeps ink currents and boss weather off by default. Weather changes at phase two and respects reduced motion. Reflection reuse is restricted to Medium. Distant geometry requires Medium or Low. Target FPS selects a budget for adaptive resolution, not a frame limiter.
- Run Device benchmark in Sandbox on waves 3, 5 or 20. Wait 1,800 ticks for automatic pause. Repeat at the same viewport and settings. Export JSON for frame times. GC is unavailable in browsers without GC performance entries. GPU queries can affect timing.
- Enable Sword arts in Sandbox. Change stance while stationary or running. Counter three separate guards without damage (up to four seconds between guards). Perfect dodge by a pursuing mob to see the 1.2s lure. Bosses and committed strikes are unaffected.
- Make a challenge code in Sandbox and use Join code on both devices. Codes carry a generated seed, wave, season, blade, formation, bond, pattern and gameplay switches. They require matching rules. Device diagnostics are local.
- Journal has three offline slots with a previous generation, skill seals and the highest scoring available personal ghost. Each ghost runs a second local simulation. Its actions cannot affect yours. The ghost and Sandbox are unranked. Skill seals count eligible recorded runs only.
- Watch a replay and expand Combat analysis. Filter the latest 256 markers seen and select one to pause half a second before it. Replay and rehearsal keep up to 12 in-memory checkpoints at 300 tick intervals. Cold restores and earlier positions may replay from the beginning.
- Boss Rush records Classic, Glass and Attrition independently. Expedition is a separate four-season branch. Carry current HP, choose 35% recovery or a blessing with a different foe. Its own clear time and flawless seal stay on device. Export a V2 backup before switching devices.
