# TARAE full demo - sound notes (label s-sound)

Scope: the SOUND of the video only (0:00-51:37, four class runs of one demo). Everything below is measured from the audio track or seen on frames. Nobody listened to it: **no statement here comes from ears**. Timbre words ("metallic", "voice-like") describe spectrogram shapes.

## 0. Method, and how far to trust it

| Item | What was done | Limit |
|---|---|---|
| Source | AAC 128 kb/s, 44.1 kHz stereo, video 60 fps | YouTube copy: nothing useful above ~15.5 kHz; the player's volume sliders are unknown |
| Loudness | ffmpeg ebur128, momentary (0.4 s) and short term (3 s) at 10 Hz | mix of music + effects + ambience |
| Music vs effects | The same music file plays in several runs. Aligning runs to the sample and taking the coherent part separates music from everything else | works only where two runs share a cue |
| Onsets | 5 ms spectral flux; counts "audible onsets", not game hits | simultaneous sounds merge, so real sound counts are higher |
| Picture timing | 60 fps bursts, 1 frame = 16.7 ms. Duplicate check at 6 places: <=0.1 % identical frames, so frame counts are valid | +-1 frame |
| A/V calibration | Gunner reload dots vs reload ticks: 30:09.18/1809.185 s, 30:09.65/09.648, 30:10.14/10.123, 30:10.62/10.625 = 0 +-1 frame | so the capture itself has no A/V offset |
| Listening help | `agy-delegate` was tried once with six neutral excerpts; it stopped with MODEL_UNAVAILABLE. Not worked around, so skipped | no words, language or instruments can be reported |

Kinds: SEEN (frames), MEASURED (audio numbers), INFERRED (my reading).

## 1. Loudness

Whole file: **-16.9 LUFS integrated, LRA 8.4 LU** (-22.8 to -14.4), true peak 0.0 dBFS, but only 6 full-scale samples, all at 51:16 (outro). Momentary p10/p50/p90 = -25 / -17.9 / -14.5.

| Run | Samurai | Fengshui | Gunner | Brawler | Outro 51:17-51:37 |
|---|---|---|---|---|---|
| LUFS | -17.2 | -16.5 | -17.2 | -16.8 | **-13.2** (loudest thing in the video) |

| Area (mean of 4 runs) | LUFS | Area | LUFS |
|---|---|---|---|
| Forest start | -17.6 | Boss 1 (toad) | -16.0 |
| Hut event | -16.7 | After boss 1 | **-25.7** |
| Path / farm / cliff | -17.7 / -17.8 / -17.8 | Field | -21.8 |
| Ring arena | -16.5 | Boss 2 | -16.2 |
| Loot after arena | -21.0 | Loot after boss 2 | -20.6 |
| Camp | -18.9 | Black load 9:00.5-9:05 | -32.9 |

**Loudness does not follow action.** 3 s windows sorted by onset density:

| Onsets/s | 1-3 | 3-5 | >5 | <1 |
|---|---|---|---|---|
| Areas, median LUFS | -17.7 (n=348) | -17.7 (563) | -17.7 (151) | -19.9 (37) |
| Boss segments (incl. aftermath) | -16.3 (293) | -16.3 (307) | -16.7 (123) | -30.2 (34, almost all aftermath) |

So a boss is only ~1.5 LU louder than walking through the forest. The only real contrast is the silence after a boss, loading, and some menus. Good for comfort, weak for drama.

**Menus** have no level of their own; they are as loud as the music passage behind them: -18 to -19 (6:10, 17:05, 38:33, 44:12) down to -32 to -34 (41:03, 47:08, 32:44).

**Ducking: none found.** Boss-2 music gain, compared between runs, stays within +-0.1 dB from quiet (-22) to loud (-12) moments. Opening the inventory changes music gain by <=0.4 dB (14:11.3-13.0, 26:38.6-41.0).

## 2. Music

### 2.1 It is a playlist, not a reactive score
Music is sample-identical between runs.

| Cue | Runs | Evidence |
|---|---|---|
| Exploration set A | Samurai = Brawler | constant offset 2257.733 s from 0:00 to 6:30 |
| Exploration set B | Fengshui = Gunner | constant offset 677.900 s from 11:20 to 17:30; first track loops every 151.41 s |
| Boss 1 cue A / B | S+B / F+G | repeats of 8.000 s / 6.857 s |
| Field cue | all | S/B reuse the run-start cue |
| Boss 2 cue | all four | repeats 8.421 s; long loop 101.05 s |

The offset stays constant through forest fights, the hut event, menus, looting and the ring arena, so **none of those change the music**. Only level borders and the boss door do. Which set plays is probably random per session (INFERRED).

Tempo, INFERRED from repeat length only: A ~110 and ~103 BPM sections; B ~138 then ~98; boss 1 ~120 or ~140; boss 2 ~114.

### 2.2 Transitions
| Moment | What happens |
|---|---|
| Boss-1 cave door 6:38.8, 17:36.8 | boss cue enters and rises ~10 LU in ~1 s (-28 to -18), before the toad acts |
| Toad dies | music leaves; **16-27 s without music** (8:08-8:30, 19:16-19:32, 32:28-32:50, 46:54-47:17) |
| Field | exploration cue returns |
| Boss 2, 9:08.5 | cue enters after a black load (~-33 LUFS): strongest contrast in the demo |
| Darkness phases | music is not re-aligned or changed |

### 2.3 Balance
| Place | Music | Total | Music below total |
|---|---|---|---|
| Explore A | -22.3 | -17.5 to -18.0 | 4.2-4.7 dB |
| Explore B | -19.6 | -16.7 to -17.3 | 2.2-2.9 dB |
| Path A | -29.1 | - | ~9 dB |
| Arena | -20.0 / -22.3 | - | 3.7-5.4 dB |
| Boss 1 | -19.8 | - | 3.3-4.4 dB |
| Boss 2 | -20.7 to -21.3 | - | 4.2-5.4 dB |

Rule of thumb: music sits ~4-5 dB under the full mix, everywhere, by static level.

## 3. Transients

### 3.1 Density (audible onsets per second)
Gunner 3.8-5.4 (boss 1: 4.98), Samurai 2.9-3.6, Brawler 2.6-3.9, Fengshui 1.6-2.9 (bosses 2.0-2.2). After boss 1: 0.7-1.7.

### 3.2 Light vs heavy (medians; background just before each onset subtracted)
Light = quietest third of clear onsets, heavy = loudest fifth. This split is by level, not by known skill.

| Class | Set | n | Centroid Hz | <100 Hz | 100-300 | 0.3-2k | 2-5k | >5k | Peak dBFS | -10 dB after |
|---|---|---|---|---|---|---|---|---|---|---|
| Samurai | light | 37 | 2096 | 18 % | 12 | 31 | 17 | 13 | -17.7 | 139 ms |
| | heavy | 22 | 1247 | 24 | 15 | 33 | 8 | 6 | -12.9 | 127 |
| Fengshui | light | 11 | 1198 | 3 | 40 | 24 | 4 | 6 | -14.1 | 84 |
| | heavy | 7 | 288 | **67** | 17 | 13 | 2 | 1 | -8.2 | 31 |
| Gunner | light | 67 | 1388 | 14 | 22 | 29 | 10 | 7 | -16.1 | 178 |
| | heavy | 41 | 1087 | 19 | 26 | 30 | 8 | 5 | -10.0 | 107 |
| Brawler | light | 49 | 952 | 18 | 30 | 20 | 7 | 3 | -16.2 | 69 |
| | heavy | 30 | 476 | **50** | 29 | 15 | 3 | 2 | -9.3 | 35 |

Heavy = lower centroid in all four classes, more energy below 100 Hz, 5-7 dB higher peak. Clearest for Brawler and Fengshui, weak for Gunner. Fengshui n is small.

### 3.3 Named hits
| Event | Centroid | <100 | 100-300 | 2-5k | Rise above bed | 10-90 % attack | -10 dB |
|---|---|---|---|---|---|---|---|
| Brawler punch 41:13.17 | 412 | 63 % | 23 | 3 | +22 dB | 41 ms | 38 ms |
| Brawler punch 41:48.33 | 319 | 38 | 42 | 3 | +23 | 33 | 33 |
| Brawler punch 42:40.93 | 273 | 42 | 39 | 1 | +23 | 30 | 53 |
| Samurai 3:52.33 | 245 | 36 | 47 | 1 | +19 | 29 | 83 |
| Fengshui 11:33.93 | 277 | 7 | 77 | 2 | +22 | 25 | 40 |
| Gunner shot 33:05.00 | **3042** | 8 | 15 | 16 (+22 above 5k) | **+29** | 65 | 85 |
| Gunner blast 23:02.27 | 606 | 8 | 56 | 5 | +22 | 128 | 159 |
| Toad landings (5) | 399-1095 | 10-37 | 32-46 | 3-10 | +11 to +16 | 30-135 | 16-168 |
| Reload tick 30:09.19 | 6069 | 1 | 1 | 25 (+64 above 5k) | +14 | 4 | 10 |

### 3.4 Layers
- **Body, not crack.** Punches put 80 %+ below 300 Hz. The 2-5 kHz layer is 1-3 %; it marks the start but carries little energy.
- **Toad landing = two cracks + body.** Broadband click, a second one 70-110 ms later, then low energy for ~0.3-0.4 s (6:55.15/.22, 18:01.27/.38, 31:17.17/.27, 32:11.34/.44, 45:10.42/.52).
- **Gunner owns the top end**, other classes the bottom; classes are separable by spectrum alone.
- **Tails** are hard to measure: -20 dB is reached at 100 ms (Brawler) but usually lost in the music bed after 0.4-1 s.

### 3.5 Sound against picture
First changed frame vs audio onset; + means sound late.

| Hit | Picture | Sound | Offset |
|---|---|---|---|
| Brawler 41:13 | flash 41:13.177 | 2473.167 | **-10 ms** |
| Brawler 41:48 | flash 41:48.340 | 2508.334 | **-6 ms** |
| Brawler 42:40 | flash 42:40.930 | 2560.930 | **0 ms** |
| Gunner 26:53 (2nd blast) | flash 26:53.783 | 1613.810-.835 | **+27 to +52 ms** |
| Toad landing 45:10 | splash 45:10.317 | 2710.390 | **+73 ms** |
| Toad 6:55 | 6:55.067 | 415.151 | +84 ms |
| Toad 18:01 | 18:01.117 | 1081.267 | +150 ms |
| Toad 31:17 | 31:17.000 | 1877.165 | +165 ms |
| Toad 32:11 | 32:11.17-.20 | 1931.325 | +125 to +155 ms |

Player punches are locked to the frame. The biggest body slam in the game is 73-165 ms late, and since reload ticks prove the capture is in sync, that lag is in the game. Statistical check over 484-552 flashes per class shows no single offset (peaks at +80 ms Samurai, 0 and +150 ms Brawler, -20 and ~+100/+195 ms Gunner), likely because muzzle flash, travel and impact mix.

## 4. Signals

| Signal | Where | Shape |
|---|---|---|
| Ring arena start (수라도의 틈) | 5:03.75, 15:58.25, 29:05.95, 43:05.3 | hit ~80 Hz, second at +0.55 s, third at ~+2 s with a whoosh; fog and yellow lines appear with it |
| Hut event start (진노한 천인의 시련) | 1:55.6, 13:10.95, 24:37.6, 39:44.2 | same sample each run; music unchanged |
| **Event complete** (same for both events) | 3:09.7, 6:04.0, 14:08.0, 16:58.9, 26:33.7, 30:06.5, 40:57.7, 44:05.7 | noise falls 250 to 100 Hz in ~0.35 s into a boom <60 Hz |
| **Loot burst** right after | 3:10-3:11.3, 6:04.5-6:07, 14:08.9, 40:58.3, 44:06.2; boss 11:01.9 | dense partials 3-14 kHz, fading ~2-2.5 s |
| Boss-2 darkness warning | 9:44.35, 10:21.17, 20:36.9, 21:34.21, 34:17.67, 35:29.3, 48:41.41, 49:54.33 | tone at 101-109 Hz, second tone x1.69 ~1.5 s later; screen goes dark **3.7-4.3 s** after the start, 8 of 8 times. Pitch varies ~1.4 semitones |
| End of darkness | 9:53, 10:35.9, 20:49.4, 34:28, 35:44.2, 48:54.5 | voice-like glide ~1000 to 800 Hz, ~1 s |
| **Low health** | 37:19-37:31 | double thump <200 Hz, 0.27 s apart, every 1.70 s, with a red screen edge; keeps going in the inventory |
| Reload | 30:08.7-11.1, 26:36.5-38.4 | one 2-15 kHz tick per bullet dot, ~0.49 s apart |
| **Skill ready** | 312 HUD flashes, e.g. 6:56.37, 31:16.43, 45:03.92, 7:53.23 | hexagon goes white then cyan for ~0.3 s. **No sound found** |
| Shard absorb after boss 1 | 8:14, 19:23, 32:35, 46:59 | rising swell, same sample |
| Menu open / move / equip-close | 0:44.8, 14:11.4, 26:38.3 / 0:45.3, 3:12.9 / 0:47.65, 0:50.8, 14:13.4 | clicks + thump 40-200 Hz / 12-14 kHz blips 60-80 ms / 2-14 kHz ring 0.3-0.5 s |

Notes
- Health threshold: red edge seen at <=29.5 % (348/1182, 387/1314) and not at 35.8 % (416/1162, 30:07). Probably 30 % (INFERRED).
- Skill ready test: spectrograms stacked over 122 flashes of one Samurai slot gave at most +1.9 dB, the same as random times (1.9-2.7 dB). Smaller groups (n=18-34) also show nothing after the flash above chance. A very quiet sound cannot be ruled out. That the flash means "ready" is INFERRED (it recurs every ~2.27 s on a short-cooldown slot).
- Menu open filters the world: highs fade over ~0.8-1 s until nothing above ~250 Hz of ambience is left (0:44.9-0:46), while music stays full.
- Menu sound comes ~135-260 ms after the first darkened frame (0:44.65 vs 44.825; 14:11.18 vs 11.44; 26:38.20 vs 38.336).
- Boss phases other than darkness have no signal I could identify.

## 5. Voices
- Short voice-like glides (~0.25 s, harmonics to 8 kHz): Fengshui, base ~450-550 Hz (14:04.6, 16:54.0, 16:57.0, 20:35, 20:45, 21:42.3); Samurai 0:04.25, 6:42; Gunner ~30:54, 30:56.5, 31:06.8. Read as effort shouts (INFERRED).
- Boss-2 death: the same ~5.5 s voiced sequence in all runs (11:01.9, 22:19.7, 37:16.0, 50:57.8), glides 500-1200 Hz plus breath noise. Words or scream: unknown.
- No long run of speech-like structure was noticed, so probably no commentator or narrator. LOW confidence, not verified by ear.

## 6. Footsteps
Steady 2-10 kHz ticks while running: period **0.284-0.294 s** (~3.4 steps/s) for Samurai 0:00, 0:11-0:16, 6:14, 8:26 (autocorrelation 0.44-0.73); Brawler 0.344 s at 47:15 (0.78). Not measurable for Fengshui 19:32 (effects missing) and weak for Gunner 32:47.

## 7. What does not work well
1. **Effects vanish** in the Fengshui run from ~19:16.5 to 20:00: total = music only, through a visible fight at 19:42-19:54; near silence (-53 LUFS) at 19:28-19:31. Returns after the black load. Not in other runs.
2. **Boss music stops** in the Brawler run at ~49:50-49:56, at the loop point, and stays off until the kill at ~50:57: over 60 s of the final boss without music.
3. **Toad slam sounds late** by 73-165 ms.
4. **Low-health heartbeat is buried** in loud fights: it sits <200 Hz where punches, slams and music also sit (not visible at 16:52-17:02).
5. **Flat loudness**: 1 or 5+ onsets per second give the same level.
6. **Music ignores events**: the ring arena has a start and an end sound but the same music.
7. **Skill ready is visual only**, at the bottom of the screen, during fights.
8. Outro is ~4 LU louder than the game (video editing, not the game).

## 8. Transferable lessons
1. Few samples used consistently carry the structure: one "complete" sound for all events, one loot burst after it.
2. Give each message its own band: reward 3-14 kHz, UI 12-14 kHz, danger tone 100-180 Hz, reload 5 kHz+.
3. Do not put a critical warning in the same band as combat hits.
4. A ~4 s audio warning before a big boss phase, always the same shape, slightly varied in pitch.
5. Heavy = more below 100 Hz, lower centroid, 5-7 dB more peak. Not a longer attack.
6. Trigger impact sound on the contact frame; check big enemy attacks, not only player hits.
7. A static mix with music 4-5 dB below the total is enough to ship; silence after a boss is the cheapest drama.
8. Low-pass the world, not the music, when a menu opens.
9. Test loop points and mixer state after long fights and level loads: both sound failures here happened there.

## 9. Not knowable from this work
Instruments, mood, timbre quality, language or words; whether vocals are speech; in-game volume settings; effect of YouTube processing; number of simultaneous voices; whether music sets are random; whether the skill-ready flash has a very quiet sound; sound of single loot pickups, chests and potions (not isolated).
