# The checks in scripts/verify

`pnpm test` checks the rules. The scripts here open the built game and play it. Each ends with 0, or with 1 and the reason.

**Before a check.** They run what is built, not what is in `src/`:

| Checks | Build first |
| --- | --- |
| Lake game | `pnpm build` |
| Open world with a browser | `pnpm build:world && pnpm build:world:web`, and `pnpm build` for `world-title` and `world-lobby` |
| Open world without a browser | `pnpm build:world` |
| Rules only | nothing |

**Database.** Every check of the open world makes a database of its own and drops it afterwards. It comes from Docker, or from the server that `HK_POSTGRES` names: `HK_POSTGRES=postgresql://postgres@127.0.0.1:5432/postgres node scripts/verify/world-hunt.mjs`. Only the scripts in the last table cannot do without Docker. `world-drain` and `world-pause` send signals that Windows does not have, and say so there.

**Ports.** Without `HK_PORT` every check of the open world takes what is free, so two never want the same one. With it the page stands on that port and the server on the next one, and a check with two worlds takes four. Shells that name one need numbers that far apart.

**Several at once.** Do not. On a machine that is busy with something else a region that gets no turn for five seconds is given up by the gateway: `World stopped on startup`, `No server` or a fight that ends in "Vùng đang khôi phục" then say nothing about the game. Run what failed once more by itself before you believe it.

**Switches of the page.** `HK_TRY=pseudo` opens switches of `src/flags.ts` in every page of a check, and a minus shuts one that is open, so that one build shows before and after: `HK_TRY=-keys,-feel,-footwork,-clips,-scenery,-layers` is the page as it was before those six. By hand it is `?try=-keys` in the address. The features of the server are `HK_FEATURES`, where a check does not have a set of its own.

**Keys.** A check never names a letter for a command of the open world. `player.ask('map')` presses the key that this page has for it, with whatever was chosen in its settings, and `keyOf(page, 'second', 'fist')` of `world-browser.mjs` only says which one it is. `second` is the skill that everybody of a calling has.

**Parts.** `HK_PARTS=foot,back node scripts/verify/world-pages.mjs` runs some parts of a long check, `pnpm verify:web --part boss,storm` the same for the lake. The head of each script names them.

The times are from 29 December 2026, one script after the other, on a Windows desktop with a graphics card that other work kept busy as well. On a quiet machine they are shorter.

## Lake game

| Script | What it covers | Time |
| --- | --- | --- |
| `web.mjs` | Every weapon, foe, boss, page and season of the Tower with keyboard, touch and gamepad. Fails on a console warning, a failed request or a leaked GPU resource. `sharp` needs `--against <build>` | 8 min |
| `journal.mjs` | The journal of runs: kept, replayed, taken over from a moment | 47 s |
| `practice.mjs` | The sandbox on a touch viewport | 65 s |
| `rehearsal.mjs` | Rewinding three seconds after a defeat, and that such a run is not counted twice | 2 min |
| `rush.mjs` | The rush through its ten gates: times, a clear, a restart, a defeat | 37 s |
| `school.mjs` | The sword school, its drills and its inspector | 73 s |
| `third.mjs` | Build codes, stances, variants of the rush, an expedition and the ghost of an earlier run | 42 s |
| `tower-callings.mjs` | Võ phu in the Tower, and Trận sư with `--calling seal` (switch `tower_classes`): what each calling fetches, what happens while a file of theirs is missing, their keys, each of the five lords, and runs that set out from the title of an empty browser and of one that has everything, and that `server/trial.js` plays again. `--parts tapes --runs 200 --seconds 300` takes 3 min, `--parts long` is half an hour of fighting in which neither memory nor the time for a tick may grow, for her with a circle that always burns, and takes 3 min, `--size 844x390 --season winter --lang vi --quality low` is a phone, `--try hub,keys` the new layout | 108 s |
| `tower-words.mjs` | The lobby and the Tower in both languages at fifteen sizes: every page, both ends of a run, a fight. No word of the other language, nothing cut, covered or too small, and how much of the picture the screen takes in a fight. `--sizes`, `--languages` and `--scenes` take a part. Needs `pnpm build:world:web` | 10 min |
| `tower-escapes.mjs` | The end of a run says how to get away from the blow that felled him, for each foe of `--foes`; from there into a duel with that foe and back; and on a phone the name he is asked for and his place stay in sight (switch `escapes`). `--part blows`, `ways` and `room` run by themselves. Needs `pnpm build:world:web` | 3 min |
| `tower-choice.mjs` | Each calling from the choice in the lobby to the board and the replay (switch `tower_classes`), with the keyboard, a gamepad and a finger, in both languages, as far as the boards from the title that stands there without the lobby, the trial of the day with all three, and how long it takes from the choice to the first floor on a poor line. `--parts room` measures on a desktop and four phones that nothing is cut or covered: the title under a notice and while a calling is fetched, a board of sixty with his own line far down, every foe in the book, the arms in the lobby. `--callings`, `--ways`, `--langs` and `--parts` name some of it. For the title of `title` and `room` it takes a build of its own, which has no lobby: `VITE_DESKTOP=1 pnpm exec vite build --outDir artifacts/title-web` | 16 min, 4 min for `--parts room` |
| `tower-foes.mjs` | Not a check but a pair of eyes: every blow of a foe or lord of the Tower from the warning to the recovery, its body from six sides, how it rises, reels and falls, what a wave of it costs and what is left on the card after six climbs. Two builds show the very same ticks. `--kinds`, `--what`, `--web`, `--season`, `--quality`, `--after 3,7,16`. Used by [the loop of the Tower's entities](../TOWER_ENTITIES_LOOP_STATE.md) | 20 s for each scene |
| `vfx/chup.mjs` | Not a check but a pair of eyes: eight whole frames of every blow and skill of the three callings in all three modes, for two checkouts to be compared blindly. The same code gives the same pictures. `vfx/mo.mjs` and `vfx/thap.mjs` film them, `vfx/sang.py` counts the flashes, `vfx/bo-phieu.mjs` deals the pairs and counts the votes. Used by [the loop of the skill effects](loop-vfx/MASTER.md) | 32 s to 85 s for one skill |
| `tower-votes.mjs` | Pairs for blind votes over those foes: whole frames from the camera of the game, eight moments on a sheet, the same in two builds but for what was changed. How a vote is run stands in `TOWER_ENTITIES_LOOP_STATE.md`. |
| `profile.mjs visual` | Pictures of fixed moments against `signatures.json`, and memory after 6 rounds (`HK_REGRESSION=check HK_SOAK=6`) | 63 s |
| `profile.mjs timing` | Loading and frame times, for `budgets.mjs` and `compare-profiles.mjs`. `HK_CALLING=fist HK_TRY=tower_classes` measures the fist fighter. See [web-perf-report](web-perf-report.md) | 39 s |

## Open world: opening it group by group

The rest of the open world opens in groups: `ground`, `story`, `people`, `runs`, `arts`, `pets`, `hunts`. `world-sets.mjs` holds the switches of each, every group with all before it, and `operations.md` ("Mở nhóm") the line for the server.

| Script | What it covers | Time |
| --- | --- | --- |
| `world-open.mjs <group…>` | Runs the checks of a group with exactly the switches it will have. `--only=visit,gate` takes some of them, `--print` shows the switches. A check that passes only with everything open has found a fault | 1 to 20 min for each group |
| `world-back.mjs` | Opens every group, puts thirteen fighters in the middle of it, takes it back and opens it again: nothing lost from the books, nobody held, and what is closed is refused on the spot with the words that belong to it. With the ground two are in a match and two accounts have codes and a Tower. Only the ground may change the tables. A group's name takes that one | 70 s |
| `world-reach.mjs` | Everything that can be opened from the screen, button by button, for somebody new, somebody in the middle and somebody who has been everywhere: no way to a page that rests, no word of a feature that is closed in this group (guild, market, lanterns, dungeons, arts, animals, hunts) unless it says that it waits, nothing cut, no Vietnamese in English. It names the buttons that it saw and could not press again. `--group=story`, `--language=en`, `--size=844x390`, `--who=new`. Pictures | 3 to 7 min |
| `world-tale.mjs` | Somebody new plays the first chapter by hand, from the dock to the last camp and back, only by the line on the screen. `--language=en`, `--size=844x390`. Pictures | 1 to 6 min: where the first stalk falls on nobody he waits 70 s for the camp each time. `HK_TELL=1` tells how it goes |

## Open world: the way in and the screens

| Script | What it covers | Time |
| --- | --- | --- |
| `world-title.mjs` | From the menu of the Tower into the world and back, a failed request, and a finger on the entry page of a phone with a gamepad | 2 min |
| `world-lobby.mjs` | The lobby: guest, character, account, a server that is gone, every size in both languages, with and without the way to Tầng Kiếp (switch `ordeal`) | 3 min |
| `world-layout.mjs` | Everything on the screen at the narrowest sizes, in play and with a page open | 2 min |
| `world-ways.mjs` | All groups of pages by one hand alone: keyboard, keyboard at 200 %, gamepad (a simulated one), thumb. In the lobby, a run of the Tower and the open world | 3 min |
| `world-pages.mjs` | Every page of the menu at every size: nothing clipped, covered or out of reach. Then going back, locks, refusals and long prices (`foot`) | 6 min |
| `world-words.mjs` | The open world in English: a fight, every page and tab with each calling, a match of two in the arena, a change of language in the middle of the fight and of the round. No Vietnamese word but names, nothing cut (`HK_CALLINGS`, `HK_SIZE`) | 8 min |
| `world-hub.mjs` | The frame of the pages with live data, and what a late answer does to it | 2 min |
| `world-area-hub.mjs` | The area page on one thumb, with a party of three | 65 s |
| `world-compare.mjs` | `styles`: the pages next to those of the Tower. `released`: the screens next to the version in `origin/deploy`, which it builds. `fight`: the picture of a fight. What was changed on purpose since that release is listed too, so look at the pairs of pictures. `HK_RELEASED` names another commit | 7 min |
| `world-mobile.mjs` | Turning the phone, the keyboard over a text field, touch controls | 2 min |
| `world-access.mjs` | Own keys, gamepad only, a phone in a gamepad (`glass`), less motion, and what may stand before the warning of Thạch Vệ, whether it is for the player or for a friend across from him (`warning`) | 4 min |
| `world-resume.mjs` | Reconnecting after 5 seconds and longer, after a lost welcome, and with a session that has run out | 2 min |
| `world-account.mjs` | Own accounts: names, passwords, other devices, deletion | 6 min |
| `world-identity.mjs` | Signing in with a provider, linking a guest, revoking a device | 71 s |
| `world-review.mjs` | The two picture galleries of reviews, from local files | 21 s |

## Open world: play

| Script | What it covers | Time |
| --- | --- | --- |
| `world-journey.mjs` | A new fighter with nothing: hunt, sell, forge | 9 min |
| `world-path.mjs` | The quests of one player after his first forge | 6 min |
| `world-guide.mjs` | The first steps with a guide, for two visitors | 43 s |
| `world-calling.mjs` | From choosing a calling to the first door, desktop and phone | 2 min |
| `world-hunt.mjs` | Hunting by itself, with keyboard, touch and gamepad | 34 s |
| `world-visit.mjs` | The short goal of a visit, in the journal and after a reload | 80 s |
| `world-bamboo.mjs` | The last bamboo camp and the falling stalk | 88 s |
| `world-gate.mjs` | The gate with a partner whose socket breaks at the reward | 4 min |
| `world-gate-field.mjs` | The gate as an event for whoever stands about. With `--loss` it is lost | 4 min |
| `world-boarding.mjs` | The ferry with a party, desktop and touch | 56 s |
| `world-salute.mjs` | The salute at the dock, and who sees it | 57 s |
| `world-warden.mjs` | A whole fight against Thạch Vệ | 2 min |
| `world-hunt-rooms.mjs` | A hunt with two browsers, one of them a phone: the search, the five stages, the lord, a lost connection. `--part` takes one half, `--part=solo --grade=2` goes alone | 4 min |
| `world-runs.mjs` | Dungeons: alone, in a public pair, asked to leave | 73 s |
| `world-lords.mjs` | One of the three lords from the door to the reward, a picture of every blow, and what is drawn meanwhile. `--lord=dragon`, `giant` or `fox`, `--hard`, `--party`, `--small`, `--level=low` | 3 to 4 min |
| `world-rift.mjs` | A rift from its first second to its last with a computer and a phone, on the shore and on the ice lake: the bar against the ledger, and pictures. `--area=shore`, `--lang=en` | 3 min |
| `world-boards.mjs` | The page of the boards on a computer and on a phone, in both languages, with 70 people on it: everybody by cultivation, the times of a dungeon, the tab of the Tower. Fails when a line runs out to the side. Pictures | 1 min |
| `world-ladders.mjs` | The profile, the page of all boards and the tasks of the day, from the lobby, the open world and the arena, on a computer and on a phone. Also a lobby without a character, without the features and without a server. `--language vi` takes one. Pictures | 2 min for each language |
| `world-seasons.mjs` | The seasons over the real board server and the real world: the boards of the Tower and of both ladders of the arena, the profile with its titles and the choice between them, the lobby, and what a guest is told, while a season runs, on its last day, between two, and with a calendar that the board cannot ask for any more. `--language vi` takes one, `--only between` one of `runs`, `last`, `between` and `unheard`. Pictures | 2 min for each language |
| `world-tower-gate.mjs` | The gate to the Tower at Bến Đèn: there, and back to the same spot from the lobby, from a run and from a fall, with nobody left in the region meanwhile, then with the gate closed. `--language vi` takes one. Pictures | up to 6 min for each language |
| `world-fights.mjs` | All five guardians of the dungeons by keyboard, nothing skipped. `HK_FIGHT=kiln:1` takes one, and needs 2 to 4 min for it | 3 min |
| `world-fist.mjs` | The fist fighter: figure, moves, what others see | 68 s |
| `world-seal.mjs` | The array master, the same way | 35 s |
| `world-still.mjs` | The Q of all three callings over the real server, with what the public one has open and without a database: nobody is carried away, and the moon, the thunder and the star strike | 40 s |
| `world-arts.mjs` | The lessons of the three arts, with a real answer to a real blow | 3 min |
| `world-depth.mjs` | One art through the realms, an own order, the second page on touch | 2 min |
| `world-realms.mjs` | The trial of a realm, a second try, its page at six sizes | 45 s |
| `world-bouts.mjs` | Two callings in one ring: rush, circle, guard | 78 s |
| `world-versus.mjs` | The ring as long as the arena is closed | 87 s |
| `world-arena.mjs` | The arena from the invitation to the result, 150 ms away, with a lost connection, one of the two with the flag `keys` and the whole row of skills | 2 min |
| `world-even.mjs` | Nothing but an account: from the lobby into the arena without an invitation, three matches with equal numbers as three classes, out to the lobby again, and with an invitation into the open world as the same fighter, in both languages. Builds a server with short rounds | 3 min |
| `world-arena-rounds.mjs` | Every way to find an opponent and every way a match can end, on a server with shorter rounds, which it builds | 5 min |
| `world-ranked.mjs` | Playing for a place: the frame in the lobby, the search, the result, a match in which one does nothing, one that is left, the boards, the books afterwards. Builds a server with shorter rounds | 3 min |
| `world-streams.mjs` | Both ladders of the arena: the two cards in the lobby, and on each ladder the page, a match for a place, its result and the board, then the profile, in both languages. Builds a server with shorter rounds | 4 min |
| `world-switch.mjs` | Changing sets at the shrine, old heroes, features switched off | 54 s |
| `world-tour.mjs` | Six scenes of a tour to look at. `--check` goes through them without a window | 2 min |

## Open world: goods and people

| Script | What it covers | Time |
| --- | --- | --- |
| `world-forge.mjs` | Two pieces from +0 to +9, every price and preview against the server | 88 s |
| `world-craft.mjs` | Making a sword at four sizes, the preview against the result | 2 min |
| `world-loadout.mjs` | A long session at the forge and a second browser with the same cookie | 84 s |
| `world-gear.mjs` | The preview of a piece against the receipt and what a neighbour sees | 65 s |
| `world-shelves.mjs` | A sword that a stored set uses cannot be melted | 42 s |
| `world-wardrobe.mjs` | Robes, jades and the souls of the lords, on all figures. Passes with the switches of the ground too | 2 min |
| `world-looks.mjs` | What a fighter wears, seen by himself and by others | 69 s |
| `world-pets.mjs` | The stable, riding, both gaits, the call | 74 s |
| `world-market.mjs` | Market, trade by hand and finery between two browsers | 54 s |
| `world-guild.mjs` | Founding a guild, admission, blocking, a private report | 50 s |
| `world-heritage.mjs` | The endings at the dock, the works of a guild, its trophy | 59 s |
| `world-teaching.mjs` | Teacher and pupil, a lent sword, an answer after hours | 68 s |
| `world-war.mjs` | A guild war with five players. Waits for a real appointment | 3 min |

## Open world: picture, motion and sound

| Script | What it covers | Time |
| --- | --- | --- |
| `world-scenes.mjs` | Pictures of ten places, to be looked at | 2 min |
| `world-stones.mjs` | Scenery drawn piece by piece and in one draw gives the same picture | 84 s |
| `world-arena-skills.mjs` | The sign of every blow in a match with all four skills, and the blow, as the one it is meant for sees it or as his own page shows it to whoever strikes (`--who own`) | 1 min |
| `world-skills.mjs` | The four skills of a calling: every key, the frames of each, what others see, what it costs to draw (`--cost`) | 34 s, 52 s with `--cost` |
| `world-vfx.mjs` | The marked ground against the area the server hits | 2 min |
| `world-field.mjs` | An incoming blow as three kinds of players see it | 85 s |
| `world-flashes.mjs` | Changes of brightness in a fight. No certificate | 2 min |
| `world-feedback.mjs` | What answers a blow: words, sound and picture, also for four players | 57 s |
| `world-feel.mjs` | The same blow with the page flag `feel` off and on, picture by picture, from the sources. Fails if the region or anybody's place differs. Prints where its trace is brightest, how long both keep their pose, what is heard and how far the view goes, and puts a sheet of each blow into `artifacts/world-feel`, to be looked at. `--calling sword,fist,seal`, `--moves cuts,narrow,wide,skills` or the name of a skill, `--who own,other`, `--foe husk`, `--size 844x390`, `--set shake=soft` for the settings, `--still` for less motion, `--whole` for the whole view, `--port 5900` | 60 s |
| `world-felled.mjs` | A foe that is struck flinches, one that is felled falls and burns away, from the sources: for how long, how far, and what twelve at once cost. Puts a sheet of each into `artifacts/world-felled`, to be looked at. `--foes warden`, `--size 844x390`, `--quality low`, `--still` for less motion, `--try=-felled` for the page as it was, `--look` for pictures without a verdict | 15 s |
| `world-fell.mjs` | Whoever is felled by a foe or by bamboo reads at once whose blow it was and the way out of it, in two lines at most. Needs `pnpm build:world:web`, and no database: gateway and region run beside the page (`world-alone.mjs`). `--size 568x320`, `--lang en`, `--by warden`, `--look` for pictures without a verdict | 25 s |
| `world-motion.mjs` | Feet that slide, turning, stopping, with `footwork` off and on | 3 min |
| `world-walk.mjs` | Letting go of the stick at any moment ends in the same place. A drag during which the page or the region was late is made again. On a busy machine about one run in ten still fails with both in time, mostly at 22 cm where 15 are allowed: that is one step of the server, 50 ms, by which his word came late | 34 s |
| `world-trails.mjs` | Both trails through the bamboo: the leader, his covered pack, the way round, the blessing of the stone | 67 s |
| `world-audio.mjs` | The sweep is heard among twenty players | 3 min |
| `world-music.mjs` | The music through a bell, a death and a reconnection. With `--battle` in a fight, with `--off` outside the area preview | 68 s |

## Open world: speed

| Script | What it covers | Time |
| --- | --- | --- |
| `world-profile.mjs` | Frame times and the time to the first frame. Many options in its head | 2 min |
| `world-hub-profile.mjs` | One fixed view, to compare two builds | 72 s |
| `world-weak.mjs` | Frame times with a slowed processor | 2 min |
| `world-memory.mjs` | What the graphics card holds at each quality | 3 min |
| `map-spots.mjs` | Draws by lot where `map-gfx.mjs --moments` takes its pictures: every season, the Tower and the arena. For judges who do not know which build is which | 1 s |
| `world-modes.mjs` | One page through the Tower, the open world and the arena, four times: nothing stays behind on the card. `--rounds` goes round more often | 1 min |
| `world-response.mjs` | From the press to the answer, at eight kinds of connection. Makes builds of its own. It measures milliseconds and fails when the clocks of page and server drift apart by more than one, so nothing else may run on the machine. The time is for `--count=20`, too few to tell anything at 180 ms. The usual 200 blows for each connection need about an hour | 10 min |

## Open world: the server

| Script | What it covers | Time |
| --- | --- | --- |
| `world-stall.mjs` | The database hangs for a while: nothing is paid twice | 20 s |
| `world-payment.mjs` | The gateway dies before and after a reward | 3 min |
| `world-recovery.mjs` | A region dies during a crossing and in a dungeon | 29 s |
| `world-drain.mjs` | A client that never says goodbye does not hold up a new version. Needs Linux or macOS | not measured |
| `world-pause.mjs` | The gateway is stopped for ten seconds. Needs Linux or macOS | not measured |

## Rules alone

No browser and no database. They print tables.

| Script | What it covers | Time |
| --- | --- | --- |
| `world-quick.mjs` | The tests of the open world that belong to the first plan | 35 s |
| `world-balance.mjs` | Income of 60 trips of 20 minutes for one, two and four players. `--rifts` opens a rift every ten minutes. `--classes` compares the three callings, `--skilled` with all four skills, and fails when one of them earns over 10% less, alone or as two | 11 min |
| `world-builds.mjs` | The three arts and their variants against each other | 3 min |
| `world-dungeons.mjs` | Time and income of each guardian. `--kinds=fox --blind` lets the bot guess in the maze | 19 s, and 3 min for the three lords |
| `world-hunts.mjs` | Whole hunts in every grade, with each calling, alone and in a party: who gets through, and what an hour of them pays | 39 s |
| `world-duels.mjs` | The callings against each other in the arena. With `--strict` an uneven pair is a failure | 2 min |
| `world-relics.mjs` | What robes and jades are worth. The run that judges is `--seeds=12 --hunts=24 --pairs=0`: whoever comes out above the limit before one lord fights again with 192 other seeds | 5 min, 50 min for the run that judges |
| `world-sparring.mjs` | The preview of a duel from both sides | 5 min |
| `rules-same.mjs` | Runs of the Tower written down with the rules of another checkout, played with those of this one: every state is the same, or it says where not. Only then does what players have saved go on working (`src/storage/compat.ts`) | 10 s for 6 minutes of play |
| `tower-balance.mjs` | How far the bot gets in the Tower with each calling at three grades of skill, on the same seeds. The middle floors of a grade may lie 10% apart. `--gifts` asks instead whether a gift is taken always or never by the better half of the runs, `--vows` whether Tầng Kiếp is harder with every rule more and leads beyond floor 5 with all three, `--set` tries other numbers. What it said last is below | 8 min for `--runs=192`, 7 min for `--gifts --runs=32` |
| `world-years.mjs` | A year of playing as the game advises | 2 min |

**The callings of the Tower, 2 January 2027**, rules `60eb18cdacbad587`, `--runs=384 --from=50000`, seeds that no number was tuned with. The floor in the middle, and the average:

| | Kiếm Sĩ | Võ phu | Trận sư | apart |
| --- | --- | --- | --- | --- |
| a beginner | 15 (14.6) | 15 (14.5) | 15 (14.3) | 0% |
| a sensible player | 22.5 (21.6) | 23 (23.8) | 23 (21.8) | 2.2% |
| an expert | 29 (28.8) | 31 (29.2) | 29 (29.8) | 6.9% |

**Tầng Kiếp, 30 December 2026**, rules `8e16d7ad11f40890`, `--vows --runs=16 --grades=2`: the floor in the middle for an expert, over all the runs with as many rules, and the average. Without what the rules take from the first floor on (`vowed` in `SWORN`) they made nobody's run harder.

| | Kiếm Sĩ | Võ phu | Trận sư |
| --- | --- | --- | --- |
| none | 28 (27.2) | 27.5 (26.4) | 28 (27.4) |
| one rule | 23.5 (23.5) | 20 (20.8) | 25 (25.9) |
| two rules | 18.5 (19.6) | 14 (14.3) | 21 (21.3) |
| all three | 13 (13.8) | 8 (7.8) | 18 (19.1) |

Runs end on the floors of the lords and just after them, so a middle jumps by a floor or two with other seeds, and the averages say more: 192 runs of an expert are too few to tell 10%. Whoever tunes a number measures it on seeds of its own, and at last with 384 runs on others.

With `--gifts --runs=32 --from=50000 --callings=fist,seal` every gift of both had between 23 and 70% of its runs in the better half, but for the mirror of a beginner as Võ phu: 19%, and 28% with `--runs=128 --from=60000`. The best is the blood lotus, for Võ phu with a beginner and a sensible player (67 and 66%) and for Trận sư with an expert (70%).

## Only with something else

| Script | What it needs | What it covers |
| --- | --- | --- |
| `world.mjs` | Docker | `pnpm verify:world`: the world from an empty database to a backup and its restore, with the features that `HK_FEATURES` names. Runs in CI |
| `world-restore.mjs` | Docker for the backup itself. With `HK_POSTGRES` the server copies instead, and the rest is the same (50 s) | What the released version has written, opened by this one and by the released one again; a backup, and its restore into a new server. Runs in CI. Run it after any new table or feature |
| `board-releases.mjs` | `git` with the released commits, `HK_RELEASES` names others (5 s) | The leaderboard server of the last releases and this one take turns with one file: each reads what the other has written, and no season loses anything |
| `world-storage.mjs` | Docker | The ledger under load, moved to a second server |
| `world-limits.mjs` | Docker, hours | Capacity, through `world-load.mjs` on a fixed image |
| `world-hunt-load.mjs` | nothing (53 s) | How many hunts one process carries |
| `world-arena-load.mjs` | a quiet machine | How many matches and waiting people the process of the arena carries |
| `world-load.mjs` | Docker only with `--image` | Many players on real sockets. `HK_POSTGRES` is enough for a trial |
| `world-expansion.mjs` | a build in `artifacts/world-expansion` | Nineteen of the checks above in a row, `pnpm verify:world:expansion` |
| `world-frames.mjs` | an older checkout | The frames of the server against those of that checkout |
| `world-audit.mjs`, `world-matches.mjs` | a read-only address in `WORLD_DB` | Receipts and duels of a running world. See [operations](mmorpg/operations.md) |
| `world-cohort.mjs`, `world-study.mjs` | a filled sheet | Sheets for people who try the game |
| `http.mjs` | the address of a deployment | Pages, models, headers and the leaderboard over plain HTTP |

`world-browser`, `world-fixture`, `world-sets`, `world-provider`, `world-inspect`, `world-lord-room`, `world-bots`, `world-budget`, `world-motion-blind`, `world-motion-stage`, `world-restore-fixture`, `finger`, `memory`, `determinism` and `soak` are parts of the checks and do nothing alone.

## What the switches were opened on

Each line is one of the list in section 8 of `docs/plan-tong.md`, with what shows it. Run it again before a switch that was closed is opened once more.

**`languages`**

| What has to hold | What shows it |
| --- | --- |
| Another language in the middle of a fight, at once and with nothing lost | `web.mjs --part language` in the Tower, `world-words.mjs` in the open world and in a round of the arena |
| No key without a line, no sentence in the code | `tests/i18n.test.ts`, `tests/words.test.ts`, `tests/world/codes.test.ts` |
| English pages without Vietnamese and the other way round | `tower-words.mjs`, `world-words.mjs`, `tests/world/voicePages.test.ts` |
| Lines a third longer fit at 375 and 1280 px | `tower-words.mjs` with the build for developers that its head names; `world-words.mjs` with `HK_TRY=languages,pseudo`, the same build in `HK_WORLD_WEB_DIR` and `HK_SIZE=375x812` or `1280x720` |
| Receipts from before the codes can be read | `tests/world/reader.test.ts`, `tests/world/voice.test.ts`, `tests/world/ledger.test.ts` with `WORLD_TEST_DB` |
| The books balance with sentences and codes side by side | `tests/world/ledger.test.ts` and `tests/world/books.test.ts` with `WORLD_TEST_DB` |
| The language goes with the account | `tests/world/tower.test.ts` with `WORLD_TEST_DB`, `tests/tower-link.test.ts`. Players get it with the switch `tower` |

**`hub`**

| What has to hold | What shows it |
| --- | --- |
| One frame, health, slots, bar of a lord, news, settings and icons for three modes; no colour and no size of type by hand | `tests/styles.test.ts`, `tests/world/shell.test.ts` |
| Each group in the same place, by keyboard, gamepad or thumb alone, one level back, one button to the fight | `world-ways.mjs`; more of the gamepad in `web.mjs --part gamepad,hub` and `world-access.mjs` (`pad`, `groups`) |
| In a fight at most 11 % of 1280x720 and 28 % of 667x375, against a lord 14 and 31 | `tower-words.mjs --scenes fight` |
| Nothing on the screen lies on anything else, nothing is smaller than a thumb | `tower-words.mjs`, `world-lobby.mjs`, `world-layout.mjs`, `world-mobile.mjs` |
| Lobby and Tower without a network | `world-lobby.mjs` takes the network away and then climbs |
| Keys of one's own still right | `web.mjs --part keys`, `tests/keymap.test.ts`, `tests/settings.test.ts`. One key for one thing in all modes comes with the switch `keys` |
| Vietnamese in slanted type | `tests/world/shell.test.ts` |
| Text at 200 % | The sizes of type are fixed, so the page is enlarged: `world-ways.mjs` at 640x360, `tower-words.mjs` at 640x360 and 568x320 with a mouse |
| Less motion, yellow warnings | `tower-words.mjs --still --set warning=yellow`, `world-access.mjs` (`calm`, `warning`) |
| The open world looks as before, but where it is meant | `world-compare.mjs` |
| No more to draw, no longer a frame | `profile.mjs` with `budgets.mjs`; for a comparison `profile.mjs` once more on a build with `VITE_DESKTOP=1`, which has the switch closed |
| From the lobby into any mode with two presses | `world-lobby.mjs`, `tests/lobby.test.ts` |

**`footwork` and `clips`**

| What has to hold | What shows it |
| --- | --- |
| A foot that stands slides less than 2 cm, a body is less than 2° off after twenty dashes and cuts, no joint jumps, oneself and another | `world-motion.mjs`, with `--try=-clips` as well |
| The legs run on under a blow | `world-motion.mjs`, `tests/figureMotion.test.ts` |
| Falling, getting up and staggering last as long as the rules, and every mark lies inside its clip | `tests/world/moveClips.test.mjs` |
| Each calling stands and walks in a way of its own | `tests/world/ownClips.test.ts`; `world-motion.mjs --sheets stroll,sprint,turn` for the eye |
| Runs of the Tower that were kept before go on | `tests/compat.test.ts`, `tests/tape.test.ts` |

**`keys`, with `skills` and its three callings on the server**

| What has to hold | What shows it |
| --- | --- |
| Keyboard, gamepad and thumbs reach every skill | `tests/keymap.test.ts`, `tests/world/skillButtons.test.ts`, `world-access.mjs` (`pad`, `glass`), `world-mobile.mjs` |
| Keys of one's own are kept, on the way in and back | `world-access.mjs` (`keys`), `tests/keymap.test.ts` |
| Whoever has played before hears once that keys, gamepad or thumbs have changed, a newcomer never, and the time in which the page stands still does not count as reading | `tests/keymap.test.ts`, `tests/reading.test.ts` |
| Nothing lies on anything else with a third column of thumbs and the book over the coin | `world-hub.mjs`, `world-layout.mjs`, `world-arena.mjs`, `world-access.mjs` (`warning`) |
| A press that cannot be used says why | `tests/world/skills.test.ts` |
| In the arena every blow is seen coming | `tests/world/arenaSkills.test.ts`, `world-arena-skills.mjs` |

**`feel` and `scenery`**

| What has to hold | What shows it |
| --- | --- |
| Nobody stands anywhere else for a blow that is felt, and the region notices nothing | `world-feel.mjs` |
| The ground speaks no louder than a warning in any season | `tests/light.test.ts`; pictures with the two values of `HK_TRY` above |
| Scenery that is drawn at once is the same scenery, with its shadows | `tests/world/scenery.test.ts` |
| Loading, frames and memory of graphics | `profile.mjs` with `budgets.mjs`, `world-profile.mjs`, `world-memory.mjs` |

**`felled`**

| What has to hold | What shows it |
| --- | --- |
| Nothing in the region depends on a flinch, and it takes no foe out of a blow, a fall or a wind-up | `tests/world/reactions.test.ts` |
| Everybody who sees it is told once who fell, in the field, in a dungeon and on a hunt | `tests/world/reactions.test.ts` |
| Whoever fell is gone within a second, a guardian within two, and leaves nothing in memory | `world-felled.mjs` |

**`escapes`**

| What has to hold | What shows it |
| --- | --- |
| Every blow that can fell him has a line in both languages, and one that is in doubt says no more than whose it was | `tests/blow.test.ts` |
| Only the swordsman is offered a duel, and only with somebody who can be called out | `tests/tower-pages.test.ts`, `tower-escapes.mjs --part ways` |
| The way on stays in sight, and so do the name and the place on 844x390, 667x375 and 390x844 | `tower-escapes.mjs --part room`, `tower-words.mjs --scenes fallen` |

**`tells`**

| What has to hold | What shows it |
| --- | --- |
| A blow sounds like the mark that is drawn for it, whoever strikes | `tests/tells.test.ts`, in fights of all three callings |
| It is loudest within a tenth of a second of the blow, however long that is wound up, and the four voices lie apart | `tests/tells.test.ts` |
| They can be told apart by ear, on the speaker of a phone as well | nobody but a listener |

**`winded`**

| What has to hold | What shows it |
| --- | --- |
| The mark stands around a foe exactly when the rules make a blow do more to him, and he can be struck | `tests/winded.test.ts`, for every kind but the gate, whose doors show it |
| It reads beside the mark of the blades and over the warnings, on stone and on snow, and runs down with his opening | pictures of `node scripts/verify/tower-winded.mjs`, also with `--season winter` |

**`banner`**

| What has to hold | What shows it |
| --- | --- |
| Whoever shields the others, and nobody else, carries it, and it goes down with him | `tests/banners.test.ts` |
| It stands over the heads of a crowd and beside his bar, on every kind that can bear a shield | pictures of `node scripts/verify/tower-banner.mjs` |

**`moonlit`**

| What has to hold | What shows it |
| --- | --- |
| Only in a storm and in an eclipse, only in a fight, and always around him | `tests/moonlit.test.ts` |
| His outline is whole on dark stone, for all three callings, and warnings are as clear in that light as outside of it | pictures of `node scripts/verify/tower-moonlit.mjs`, with `--try=-moonlit` beside them |

**`overhead`**

| What has to hold | What shows it |
| --- | --- |
| Whatever is drawn on the ground for a heavy blow is heard, and loudest as it strikes, whoever draws it. Light blows stay silent | `tests/overhead.test.ts`, which also plays a run of every calling |
| Lightning has a voice of its own, told apart from the other four by its colour | `tests/tells.test.ts` |
| In the real page the hum of a bolt is loudest within a tenth of a second of the strike | `node scripts/verify/tower-overhead.mjs` |

**`regrip`**

| What has to hold | What shows it |
| --- | --- |
| A fight that was stopped goes on as soon as he walks or presses something, and without that after 1.5 seconds | `tests/regrip.test.ts` |
| In the real page, with a finger and with keys: it starts within 0.15 seconds of the touch, nothing waits while nobody is about, and the ring is gone once it goes on | `node scripts/verify/tower-regrip.mjs` |

**`pairs`**

| What has to hold | What shows it |
| --- | --- |
| A lotus names the pair it is a step towards once the pair is begun, and only if it brings him closer. The last step is left to the words of what it wakes | `tests/pairs.test.ts` |
| In the real page, in both languages, at four sizes and with all eight blessings in turn: every label says the right step, no words of two labels meet, and none is cut off. The places of the labels on a phone held sideways do not hang on the switch | `node scripts/verify/tower-pairs.mjs` |

**`reels`**

| What has to hold | What shows it |
| --- | --- |
| The line says what the rules say: the same limit, the same time in which nothing shakes him, full as he reels and empty once he kneels | `tests/reels.test.ts`, which also plays a run of every calling |
| In the real page, at four sizes: it stands where he is shaken to, tells of his reeling within 0.12 seconds, and lies on no word | `node scripts/verify/tower-reels.mjs` |

**`foils`**

| What has to hold | What shows it |
| --- | --- |
| A blow that meets a wind-up is told for what it has done, on the very tick, for every calling, and none goes by unsaid. Lords and gates are left out | `tests/foils.test.ts` |
| The sign springs apart, flares up, or ends as quietly as ever; what runs out still lands | `tests/foils.test.ts` |
| The same in the real page, with pictures | `node scripts/verify/tower-foils.mjs` |

**`lamps`**

| What has to hold | What shows it |
| --- | --- |
| One for every lord of the run and none in a duel, on open water, clear of whatever stands in the pond | `tests/lamps.test.ts` |
| His own is set down by his grave and drifts round the stones to its place; those of a run that is taken up again are simply there | `tests/lamps.test.ts` |
| They burn low before a lord and in an eclipse, and are gone while the water is his | `tests/lamps.test.ts` |
| The same in the real page on three sizes of screen, with pictures, and the player is told once what they are | `node scripts/verify/tower-lamps.mjs`, and with `--try=-lamps` that the switch takes all of it away |

**`mends`**

| What has to hold | What shows it |
| --- | --- |
| Whatever the rules tell of is seen once and heard, the more of his health the more of it, in a colour that is neither that of a warning nor that of souls | `tests/mends.test.ts` |
| His bar lights up for what he wins back at one stroke, not for a trickle and not for a new run | `tests/mends.test.ts` |
| The same in the real page for each calling, on three sizes of screen, with pictures | `node scripts/verify/tower-mends.mjs`, and with `--try=-mends` that the switch takes all of it away |

**`amounts`**

| What has to hold | What shows it |
| --- | --- |
| Every number over a lotus is what the rules then do, for each blessing, each of its levels, and with an oath or a vow that changes it | `tests/worth.test.ts` |
| A further level goes on from what he has, and always has a number. His fervor, which comes and goes, changes none | `tests/worth.test.ts` |
| In the real page, for each calling and in both languages: three levels of two blessings are taken, each does what its label has said, and his page says what they have come to | `node scripts/verify/tower-amounts.mjs`, and with `--try=-amounts` that the switch takes all of it away |
| The words and the numbers have their place over three lotuses, at a first level as well, at five sizes | `node scripts/verify/tower-pairs.mjs` |

**`heat`**

| What has to hold | What shows it |
| --- | --- |
| What his page says of his fervor is what the rules make of it, for each calling | `tests/heat.test.ts` |
| One ring for every calling, on a desk and under two thumbs, which screen readers are told of once. He is told once in a run what it is | `tests/heat.test.ts` |
| In the real page, for each calling: it goes up with the souls of a crowd and down at rest, always within a hundredth of the rules | `node scripts/verify/tower-heat.mjs`, and with `--try=-heat` that the switch takes all of it away |
**`swells`**

| What has to hold | What shows it |
| --- | --- |
| Every ring that a brute, a toad, a warden, a giant or a dragon sends was told of, from the right place and as far as it then runs, and none is told of that does not come | `tests/swells.test.ts` |
| The hop of a warden, a brute before floor 6 and all other blows of theirs say nothing | `tests/swells.test.ts` |
| In the real page, for each calling and in both languages: the line stands around the sign and stays until the ring has come there, and the note comes once | `node scripts/verify/tower-swells.mjs`, and with `--try=-swells` that the switch takes all of it away |

**`beckons`**

| What has to hold | What shows it |
| --- | --- |
| A sign stands for the bell and for the closest lantern of the boat only while they are out of the picture and worth going to | `tests/beckons.test.ts` |
| It stands inside the picture on the right side, and a lane further in where an arrow points that way | `tests/beckons.test.ts` |
| In the real page, for each calling: it is there, goes when the bell comes into the picture, and steps back before a blow | `node scripts/verify/tower-beckons.mjs`, with `--try=-beckons` as well |

**`midway`**

| What has to hold | What shows it |
| --- | --- |
| The mark stands where every lord changes, and the roar empties his balance and lets no blow through, as the words say | `tests/midway.test.ts`, which also plays a run of every calling |
| In the real page, at four sizes, with a note over the fight and without: the mark and the cracks lie on the bar and on no word, the mark lights up, and goes once he has changed | `node scripts/verify/tower-midway.mjs`, with `--try=-midway` as well |

**`refusals`**

| What has to hold | What shows it |
| --- | --- |
| The reason is the one the rules have: where a press of E or R is told off nothing comes of it, and where it is not one comes | `tests/refusals.test.ts`, in a run of the swordsman |
| In the real page, at four sizes: each reason is read and heard, goes by itself, lies on no button, and a key that is hammered knocks once | `node scripts/verify/tower-refusals.mjs`, with `--try=-refusals` as well |

**`layers`**

| What has to hold | What shows it |
| --- | --- |
| Each calling has a hand of its own, none has the colour of a warning, and a rival is drawn as before | `tests/world/hands.test.ts`, `tests/world/blows.test.ts`, `tests/world/depths.test.ts` |
| Whoever has turned shaking off sees nothing bent | `tests/world/lens.test.ts` |
| No skill flashes more than twice a second | `world-flashes.mjs` |

**`shine`**

| What has to hold | What shows it |
| --- | --- |
| Each blow and skill has more to it than without, and leaves nothing behind; whoever misses gets no flower, and bronze is never on the ground nor seen for more than six frames | `tests/world/shine.test.ts` |
| What a rival does is drawn as it is without, with his warnings as clear as before | `tests/world/shine.test.ts`, `world-arena-skills.mjs --who other` |
| The Q of the Open World and the former one tell the same: a fist goes in as bronze and comes out as thunder, a brush has the colour of its system and of no other, a sword is made of threads | `tests/world/shine.test.ts` |
| A hit on the rival in a duel belongs to the blow it comes from, and looks as it does on an enemy | `tests/world/blows.test.ts`, `tests/world/shine.test.ts` |
| Đại Trận throws its light on the ground once, with the blow, and does not come down when it is broken off | `tests/world/shine.test.ts` |
| The Tower has the same light, and holds the same poses around the frame in which a blow lands | `tests/layered.test.ts`, `tower-callings.mjs --calling fist` and `--calling seal` |
| A pose is held before a blow and after it, and the blow still lands in its own frame | `tests/world/held-poses.test.ts` |
| Nobody stands elsewhere, and the region notices nothing | `world-feel.mjs --calling fist`, with `HK_TRY=-shine` as it was before |
| The desktop build still knows its own drawing code | `python3 -m unittest discover -s scripts/ue5` |

**`limelight`**

| What has to hold | What shows it |
| --- | --- |
| Body, veil and weapon of whoever is played stand in the stronger light, in all three modes; enemies, lords and Tâm Ma are drawn as they were, by the same program | `tests/limelight.test.ts` |
| Nothing but the light on him changes, for each calling, man and woman, in every season, in a storm and under an eclipse | `map-gfx.mjs --calling fist`, with `--other` for the other body and `--try=-limelight` as it was before |
| A frame takes no longer | `map-gfx.mjs --time --against` with a build from before |
| The desktop build still knows its own drawing code | `python3 -m unittest discover -s scripts/ue5` |

**`tower_layers`**

| What has to hold | What shows it |
| --- | --- |
| Each blow is told of once, before it lands and where it does, also when it is fast and when frames are long | `tests/layered.test.ts` |
| At most five of those whom a blow strikes are marked, the nearest first | `tests/layered.test.ts` |
| The desktop build still knows its own drawing code | `python3 -m unittest discover -s scripts/ue5` |
| Every skill and the last blow on a lord, with what they cost to draw | `tower-callings.mjs` for fists and seals |

**`fist_real`**

| What has to hold | What shows it |
| --- | --- |
| Dust, stone and breath stand for every line and light of the player's own fists but those of `shine`, in the colour of the ground, and nothing changes for a rival or another calling | `tests/world/heavy.test.ts` |
| Until its two pictures are there, or if they never come, everything is drawn as before | `tests/world/heavy.test.ts` |
| The pictures lie where the game looks for them, and can be made again | `tests/world/heavy.test.ts`, `node scripts/blender/heavy/build.mjs` |

**`seal_real`**

| What has to hold | What shows it |
| --- | --- |
| The circles of the player's own array master are cut into the ground, stones on the rim tell the beats that are left, and nothing changes for a rival or another calling | `tests/world/arrays.test.ts` |
| Until its two pictures are there, or if they never come, everything is drawn as before | `tests/world/arrays.test.ts` |
| The pictures lie where the game looks for them, and can be made again | `tests/world/arrays.test.ts`, `node scripts/blender/array/build.mjs` |

**`figures`**

| What has to hold | What shows it |
| --- | --- |
| Everybody is drawn as the man or the woman of his calling, in the open world, in matches and in the Tower, and his reflection too | `tests/world/figures.test.ts`, `world-skills.mjs --body both` |
| Who had a fighter before keeps him and is asked once which of the two he wants to be. The choice is free and changes nothing else about him | `tests/world/bodies.test.ts`, `tests/calling-page.test.ts` |
| A value that the server does not know is refused, and the choice never gets into tapes, scores or damage | `tests/world/bodies.test.ts` |
| The six have every clip of their calling, as long as before, and their feet stay where they are put | `pnpm assets:check`, `tests/bearing.test.ts`, `tests/world/moveClips.test.mjs` |
| With the switch shut everybody looks and moves as before | `tests/world/ownClips.test.ts`, `tests/world/late.test.ts` |
| The figures can be made again from what lies in this repository | `node scripts/assets/build.mjs --only sword-m,sword-f,fist-m,fist-f,seal-m,seal-f` |

**`tower`, with `account` and `tower` on the server**

| What has to hold | What shows it |
| --- | --- |
| Signing in, codes for a lost account, taking it back and deleting it | `world-account.mjs`, `world-identity.mjs` |
| What is on this device is taken over once, after he has seen it, and can be undone | `tests/tower-link.test.ts`, `tests/world/tower.test.ts` with `WORLD_TEST_DB` |
| The books of the live server balance after a day with it | `books` in `/healthz`, weighed anew once a day and written into `world_audit` |
| From the open world into the Tower and back to the same spot | `world-tower-gate.mjs` |

**`ordeal`**

| What has to hold | What shows it |
| --- | --- |
| A run with hard rules stands on its own boards and on no other | `tests/board.test.ts`, `tests/vows.test.ts` |
| The boards of the release before are kept, and both servers can take turns on one file | `board-releases.mjs` |
| The row in the lobby fits at every size | `world-lobby.mjs` |
| The end of a run shows his place and the way on in a low window | `web.mjs --part screens`; pictures at 1280x720 and 844x390 |
