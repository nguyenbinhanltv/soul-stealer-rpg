# Status

As of 31 December 2026. Three modes are live at https://soul-stealer.alandev.io.vn, each with three callings and in two languages: the Infinite Tower, the Open World and the Arena. Until 28 December everybody had the Tower alone, with one ronin and no account. What was added to the Tower since the first release is listed in [feature-backlog.md](feature-backlog.md), what the other two are made of in [operations.md](mmorpg/operations.md).

A guest plays the Tower without an account, and what he reaches stays in his browser. The Open World asks for an invitation code to make a character, and has four places in each of its two areas. The Arena asks for a character with an account, and has room for four matches at once.

## Done

| Part | State |
| --- | --- |
| Models | Twenty-eight GLB files, 25.6 MB in total, checked against `scripts/assets/contract.json`. Twenty-four are built by Blender scripts, among them nine flying weapons in three families and the strokes of a brush; the ronin comes from the workshop of AAA Studio, and the Brawler and the Seal Master are put together like him in `scripts/vophu` and `scripts/transu`; the last file holds how the three stand, walk and turn |
| Callings | Swordsman, Brawler and Seal Master (Kiếm Sĩ, Võ phu, Trận sư), each with four skills on Q, E, R and F, in every mode. In the Tower the Swordsman keeps what he had there: three of the keys, One Flash in the dash, formations and ten thousand swords. [classes.md](mmorpg/classes.md) has the rules and the numbers |
| Open World | Two areas, Bến Đèn and Băng Hồ, with ten realms, a story in six chapters, dungeons, hunts, rifts, gear, trades, animals and a path of mastery for each calling. A server decides every blow, and whoever falls in the field reads whose it was and the way out of it. [operations.md](mmorpg/operations.md) |
| Arena | One against one, best of three rounds, with one's own gear or at equal strength, against somebody of about the same Might, a friend or a shadow. After 30 seconds without an opponent a machine of the same Might steps in, and that match is not recorded. No match counts for a rank yet |
| Account | Sign-in with Google. It carries the character, what was reached in the Tower, the language, the keys and accessibility to every device, and turns floors of the Tower into Ash for the character. A code brings a lost account back |
| Languages | English and Vietnamese, taken from the browser and chosen again in the lobby or the settings, in the middle of a fight as well |
| Combat | Move, dash, auto-slash or manual burst, blades that lock on, fly and return in three formations, get a foe each when he holds the throw and points, or form a wheel fed by fervor, a third cut that follows his step, foes that knock over others when they are sent flying, and each family of them undoes one sort of enemy and awakens to a power of its own at the last tier; a slash at the last moment turns a blow aside, sends fire back or takes lightning into the flying blades, a dodge at the last moment slows every enemy, and a dash through one that reels cuts it down; a dash that is held turns into a ride on one of his blades; souls fill the katana until its third cut lets them fly; elites shield others, explode or slip behind the ronin; toads steal souls until someone fells them; spiders hang webs that hold his swords until he cuts them out; ghosts hold him under water until he tears free; a gate lets the drowned out until someone brings it down; bamboo grows out of the pond on the second floor of a season, falls on a crowd when he cuts it and throws him on when he dashes past; a boat goes round the dais on the first, with souls in lanterns for him to cut down and a ferryman who strikes at whoever comes near; ghost soldiers march across it on the third, tread on friend and foe, and throw spears at whoever moves while they look; in winter heavy blows break holes in the ice, which freeze over again with whoever stands in them, and who falls sealed in ice bursts over the others; in autumn gusts take sides with whoever has them at his back, and leave whirls of leaves that he can send through a crowd; what he does well fills his sword intent, which calls ten thousand swords out of the pond; after the first boss a spirit crane circles above him and strikes down whoever is about to hit him from behind; whoever falls by his own hand stops time for an instant, and the last on a floor gets a moment of its own |
| Souls | Orbs, fervor, blade tiers I to V, merging |
| Progression | Floors without end, each harder than the last, every fifth with a boss: a warden who calls on the season in his second phase, the ronin's own reflection, a dragon that floods the pond, a giant skeleton that reaches everybody from where it stands, and a fox with nine tails who hides among her own shadows, in an order that differs from run to run, each with an entrance of its own and waiting on its knees for a last stroke, after which its soul serves him and comes when One Flash calls; an omen over every season from floor 11 on; lasting strength for every floor survived, endless ranks, an ordeal by lightning for whoever has risen, four seasons, a blessing out of three lotuses between floors, a bond for every two that are twins, and from floor 9 on a black lotus with an oath that gives and takes, once in a run |
| Book of souls | Thirteen foes and fifteen blades to be turned about in 3D, with a tale, advice and a count of the fallen; foes he has met show what they do, and the others are drawn in ink. Kept in the browser |
| Duels | Anybody in the book he has met, called out alone or in a group of up to fourteen, with the same three blades every time; best time and three marks for each. The marks open four more ways to begin a run |
| Leaderboard | Best run of every player, for all time, for every week of the last year, and for the trial of each of the last 30 days, one run that is the same for everybody. The server plays each run again before it counts. Pages, details of a run, another name, a second device, and the way off it; daily copies: [leaderboard-plan.md](leaderboard-plan.md). The boards of the realms and of the dungeons stand on the same page |
| Sound | 46 synthesised effects and instruments and a flute that is blown live; music for each season that follows how hot the fight is, and a theme for each lord; volumes of their own for music and effects |
| Interface | A lobby with the three modes, and one frame for all of them with the same six groups of pages: Character, Arts, Map, Company, Records and Menu. HUD, touch controls, gamepads with their own key caps and vibration, pause, settings that are kept, with keys of his own and warnings in yellow for the colour-blind, arrows at the edge for whoever strikes from beyond it, who felled him and who hurt him most, an inspector for what a frame costs and what goes on in the fight, and a picture mode that paints the moment in ink or as a woodblock print and saves it |
| Delivery | A push to `main` builds and tests the image, and Argo CD rolls it out: [DEPLOYMENT.md](DEPLOYMENT.md) |

An independent review before release reported 15 faults. All of them have been dealt with.

## Switches

What is built, and whether everybody has it: all switches of the page and all features of the server stand here. One of the page opens with its default in `src/flags.ts`; its name in the address, as `?try=clips`, opens it for one tab, and `?try=-clips` shuts it. A feature of the server opens with its name in `WORLD_FEATURES` in `deploy/k3s/app.yaml`, in groups that can be closed again: [operations.md](mmorpg/operations.md#mo-nhom). What each was opened on is in [checks.md](checks.md#what-the-switches-were-opened-on). `tests/switches.test.ts` fails when one is missing here, or stands here otherwise than in those two files.

The groups from `arena_skills` on opened one after the other from 31 December 2026.

| Where | Switch | What it opens | State | Since |
| --- | --- | --- | --- | --- |
| page | `languages` | The choice between English and Vietnamese | open | 31 December 2026 |
| page | `hub` | The lobby, and the pages of the Tower in the frame that all modes share. Not in the desktop build | open | 31 December 2026 |
| page | `tower_classes` | The choice of a calling in the Tower | open | 30 December 2026 |
| page | `tower` | The Tower on the account: the same on every device, and Ash for its floors | open | 31 December 2026 |
| page | `keys` | Q, E, R and F for the four skills in every mode, and keys of their own for the pages of the Open World | open | 31 December 2026 |
| page | `feel` | Blows in the Open World that are felt: a short stop, a brighter trace, a sound for the swing, a view that gives a little | open | 31 December 2026 |
| page | `footwork` | Legs and torso apart and feet that stay on the ground, for everybody in the Open World | open | 31 December 2026 |
| page | `clips` | Ways of their own for the Brawler and the Seal Master to guard, dash, call, die and greet, and for all three to stand, walk and turn | open | 31 December 2026 |
| page | `scenery` | Light from the sky of the season, mist on the ground, and stone, wood, earth and snow drawn as such | open | 31 December 2026 |
| page | `layers` | One's own blows and skills drawn in layers, in a hand of its own for each calling, in the Open World and the Arena | open | 31 December 2026 |
| page | `shine` | Light, height and held poses for one's own blows of fists and of the brush and for all skills of both, in the Open World, in the Arena and in the Tower, and Huyền Nguyệt made of threads like every other cut. A calling's two Q, the one of the Open World and the former one, look like one another, and a rival in the Arena shows a hit as an enemy does. What a rival does looks as before | open | 1 January 2027 |
| page | `tower_layers` | The same in the Tower | open | 31 December 2026 |
| page | `fist_real` | The Brawler's own blows and skills as simulated dust, broken stone and breath, wherever they are drawn in layers | open | 31 December 2026 |
| page | `seal_real` | The Seal Master's own circles cut into the ground, standing stones and flowing ink, wherever they are drawn in layers | open | 31 December 2026 |
| page | `figures` | Six new figures, a man and a woman for each calling, and the choice between them in every mode | open | 1 January 2027 |
| page | `felled` | Whoever is felled in the Open World is seen to fall and to burn away. That a small foe flinches when it is struck comes from the server and has no switch | open | 1 January 2027 |
| page | `ordeal` | Tầng Kiếp: one to three hard rules for a run in the Tower, with boards of their own for everybody and for each calling | open | 31 December 2026 |
| page | `escapes` | The end of a run in the Tower says how to get away from the blow that felled him, and the swordsman may cross swords with whoever dealt it | open | 1 January 2027 |
| page | `tells` | A heavy blow in the Tower is heard by what is drawn on the ground for it, and is loudest as it lands | open | 1 January 2027 |
| page | `winded` | In the Tower whoever is out of breath after his blow has a mark around him that runs down with his opening | open | 1 January 2027 |
| page | `banner` | In the Tower whoever shields the others carries a banner of gold on his back | open | 1 January 2027 |
| page | `moonlit` | In the Tower the moon lights the stones around whoever plays, in a storm and in an eclipse | open | 1 January 2027 |
| page | `overhead` | In the Tower lightning, spears, bursting cores and the figures of the lords are heard coming, and a leap is loudest as it lands | open | 1 January 2027 |
| page | `regrip` | In the Tower a fight that was stopped goes on once there is a hand on the controls again, or after a second and a half | open | 1 January 2027 |
| page | `pairs` | In the Tower a lotus says which pair of blessings it is a step towards, and how far he has come with it | open | 1 January 2027 |
| page | `reels` | In the Tower a line under the health of a lord shows how near he is to reeling, and how long nothing shakes him after that | open | 1 January 2027 |
| page | `foils` | In the Tower the sign on the ground springs apart where a blow has broken an attack off, and flares up where it has not; the cut sounds higher or duller to match | open | 1 January 2027 |
| page | `lamps` | In the Tower every lord felled in the run leaves a paper lotus with a flame on the pond, twenty at most. Only to be seen | open | 1 January 2027 |
| page | `mends` | In the Tower health that comes back, 5 or more at once, is seen on him and on his bar, and heard. Only to be seen and heard | open | 1 January 2027 |
| page | `amounts` | In the Tower the words over a lotus say how much its blessing gives, from what to what, and his page how much those he has do. The numbers are taken from the rules, which stay as they are | open | 1 January 2027 |
| page | `heat` | In the Tower a ring round his face says how high his fervor is, for all three callings, he is told once what it does, and his page says how much harder and faster his blows are just now. The rules stay as they are | open | 1 January 2027 |
| page | `swells` | In the Tower the sign of a blow that sends out a ring has a broken line around it where that ring will end, with arrows running out to it, and the first of them is explained | open | 1 January 2027 |
| page | `beckons` | In the Tower a round sign at the edge of the picture shows the way to the great bell when it is time to strike it, and to the boat of the dead while one of its lanterns hangs. Both are out of the picture more than half of that time. It steps back while a blow is coming from beyond the edge | open | 1 January 2027 |
| page | `midway` | In the Tower the mark in the middle of a lord's bar lights up in the last stretch before he roars and changes, a note says once that the roar empties the line below, and the line under his bar says that nothing touches him while he roars | open | 1 January 2027 |
| page | `refusals` | In the Tower the swordsman too reads why E and R do nothing yet: how long the blades still rest, or that fervor is short. For every calling a skill that is not ready answers with a dull knock | open | 1 January 2027 |
| page | `terrain` | In the open world the ground is turf with an edge of ink, bare soil, and trails that are seen as trails | open | 1 January 2027 |
| page | `ring` | The floor of the arena has a border of pale stone, signs cut into it, and the light of the moon between the two who fight | open | 1 January 2027 |
| page | `shallows` | Shallow water shows what lies under it, and that of autumn is cool under its red sky | open | 1 January 2027 |
| page | `floes` | The way over the frozen water is made of plates of broken ice, and along its banks lie those that the ice has pushed up | open | 1 January 2027 |
| page | `banks` | Wet ground with stones in it and a line of foam lies over the edge of every water of the Open World | open | 1 January 2027 |
| page | `dusk` | In autumn what the low sun does not reach is blue instead of orange, and leaves and petals lie on the ground of the Open World | open | 1 January 2027 |
| page | `crags` | Rocks of the Open World and around the Arena are split blocks that lean on each other | open | 1 January 2027 |
| page | `moonpath` | In the Tower the pond shows the moon or the sun as a disc that ripples cut into strips, not as a stain | open | 1 January 2027 |
| page | `outskirts` | Around the arena: banners with a sign on them, bare dark ice along the border, and ridges and a moon once the camera comes down | open | 2 January 2027 |
| page | `blossoms` | The inside of a cherry is its shade and no longer as pink as its flowers, which are paler towards the sky | open | 2 January 2027 |
| page | `plinth` | The great bell stands on laid stones with a lotus carved into them, and no longer on a plain round | open | 2 January 2027 |
| page | `drowned` | The stones in the middle can be made out under the flood of the dragon | open | 2 January 2027 |
| page | `ashen` | Ash lies on the bricks of the kiln's yard, and a red warning stands out from them | open | 2 January 2027 |
| page | `chart` | The compass of the open world shows land and water under its trails, and which way one looks | open | 2 January 2027 |
| page | `calm` | In spring, summer and autumn the turf of the open world is a wash of ink in whole patches, and no longer strokes, pebbles and fallen leaves all over. A trail through snow is one stroke with a hard edge; it needs `terrain` | open | 2 January 2027 |
| page | `drifts` | Where two seasons of the open world meet, petals and leaves lie in one bed; it needs `dusk` | open | 2 January 2027 |
| page | `sightline` | No crown of leaves of the Open World stands between the camera and the hero, or a foe close to them: the leaves come off in a breath, and the shadow stays; it needs `scenery` | open | 2 January 2027 |
| page | `massed` | Crowns of leaves of the Open World are masses of ink in three tones, light above and dark below; it needs `scenery` | open | 2 January 2027 |
| page | `inkpool` | The pool round the floor of the Tower is ink in every season, darker than the stones one fights on; the four workshops keep their water; it needs `scenery` | open | 2 January 2027 |
| page | `bleached` | The worn ground of autumn is bleached straw and the snow is white, so that whoever fights on them stands dark before them; it needs `scenery` and `calm` | open | 2 January 2027 |
| page | `inkland` | In spring and summer the turf lies as a few large shapes of ink on pale ground; it needs `scenery`, `calm` and `bleached` | open | 2 January 2027 |
| page | `cleared` | What has faded before the player leaves nothing behind, neither the lit pane of a lantern nor bare boughs, and the lilies of the dock lie on the water; it needs `sightline` | open | 2 January 2027 |
| page | `swept` | The floor of the Tower is one pale stone to its very edge with joints of ink and no moss, and the roofs of its lanterns are dark; the seal and the workshops stay; it needs `scenery` | open | 2 January 2027 |
| page | `spotlit` | Only a narrow round of the floor of the Arena is light, where the two fight, and the night around it is deeper; it needs `nightfall` | open | 2 January 2027 |
| page | `ridges` | The boulders round the pond of the Tower have bare ridges, dark grooves and wet feet; it needs `scenery` | open | 2 January 2027 |
| page | `hewn` | The stones of the Arena show the strokes of the chisel, and edges that are worn pale; it needs `arenaline` | open | 2 January 2027 |
| page | `moonwater` | The waters of the open world mirror a sky of their season, with the moon on them; it needs `moonpath` | open | 2 January 2027 |
| page | `gouges` | Third cuts and broken ground stay on the floor of the arena for some seconds | open | 2 January 2027 |
| page | `nightfall` | Beyond the border of the Arena it is night, and around a fight with a lord of the Tower it grows dark, so that the two who fight are what one sees | open | 1 January 2027 |
| page | `savage` | In the Tower the blows of foes and lords leave a stroke of their own in the air and a mark of their own on the ground, such as four nails where a drowned husk claws | open | 1 January 2027 |
| page | `limelight` | Whoever is played, in all three modes, stands in more light than the ground, so that cloth, gold and skin have the colours they were painted with, and his backlight comes from above only. Enemies and lords look as before | open | 2 January 2027 |
| page | `pseudo` | Longer words with more accents, to see what does not fit. Does nothing in a build | closed | never: it is a tool |
| server | `realm` | Ten realms and the three doors between them | open | 28 December 2026 |
| server | `classes` | The three callings of the Open World | open | 28 December 2026 |
| server | `account` | Signing in before there is a character, and codes for a lost account | open | 31 December 2026 |
| server | `tower` | The Tower on the account, and what its runs are worth in Ash | open | 31 December 2026 |
| server | `gear` | Forging and its qualities | open | 31 December 2026 |
| server | `jobs` | Trades and their orders | open | 31 December 2026 |
| server | `stature` | Strength and health from realm and gear, summed up as Might | open | 31 December 2026 |
| server | `relics` | Robes, jades and the souls of the lords | open | 31 December 2026 |
| server | `arena` | The Arena, in a process of its own | open | 31 December 2026 |
| server | `skills` | Four slots for skills in the Open World | open | 31 December 2026 |
| server | `skills_sword` | The four skills of the Swordsman | open | 31 December 2026 |
| server | `skills_fist` | The four skills of the Brawler | open | 31 December 2026 |
| server | `skills_seal` | The four skills of the Seal Master | open | 31 December 2026 |
| server | `skills_still` | A Q for each calling that keeps their feet where they are, in the Open World and the Arena. The Tower has it without a switch | open | 1 January 2027 |
| server | `falls` | Being thrown down and being shaken | open | 31 December 2026 |
| server | `arena_skills` | The four skills in the Arena | open | 31 December 2026 |
| server | `story` | Chapters, side jobs and the next thing to do | open | 31 December 2026 |
| server | `routes` | Being led to a place that is pinned on the map | open | 31 December 2026 |
| server | `teaching` | Lessons at the training dummy and borrowed swords | open | 31 December 2026 |
| server | `home` | The house at the dock: a keepsake on show and lanterns on the water | open | 31 December 2026 |
| server | `echoes` | The keepsake of the words passed on | open | 31 December 2026 |
| server | `runs` | Dungeons, and a ticket that keeps the way for 72 hours | open | 31 December 2026 |
| server | `arts` | The specialties of the callings; alone it means all three of the next lines | open | 31 December 2026 |
| server | `body_art` | Tá Lực, of the Brawler | open | 31 December 2026 |
| server | `sword_bond` | Truy Ảnh, of the Swordsman | open | 31 December 2026 |
| server | `formations` | Trấn Lộ, of the Seal Master | open | 31 December 2026 |
| server | `pets` | Animals to ride and to take along | open | 31 December 2026 |
| server | `auto` | Hunting by itself, for a character with an account | open | 31 December 2026 |
| server | `hunts` | Ải săn: hunts in rooms of their own, in three grades | open | 31 December 2026 |
| server | `lords` | Three dungeons with lords of the Tower: Vực Rồng, Đồi Xương and Động Hồ Ly | open | 31 December 2026 |
| server | `rift` | A rift of 60 seconds over a camp | open | 31 December 2026 |
| server | `boards` | The boards of the realms and of the times in the dungeons | open | 31 December 2026 |
| server | `daily_tasks` | Three tasks a day, in whichever mode | open | 31 December 2026 |
| server | `tower_gate` | A gate at Bến Đèn into the Tower and back | open | 31 December 2026 |
| server | `ranked` | Matches for a rank | closed | not yet: opens as a trial, together with the ladder of equal numbers |
| server | `arena_even` | The Arena for whoever has nothing but an account, and equal numbers for both in a match without gear | closed | not yet: opens with the owner's word |
| server | `ranked_even` | Matches with equal numbers for a rank on a ladder of their own | closed | not yet: opens on the day of `ranked` |
| server | `season` | Seasons and their titles | closed | not yet: follows `ranked`, eight weeks long |
| server | `guild` | Guilds and what they build | closed | not yet: wants somebody on duty |
| server | `market` | The market and trading by hand | closed | not yet: wants somebody on duty |
| server | `pvp` | The old duels at Băng Hồ | closed | never: `arena` has taken their place |

## Not verified

- **Sign-in with a real Google account since accounts opened on 31 December, and Ash after a run in the Tower on the live server.** The checks use a provider of their own. A real sign-in worked on 28 December, before that; a second device and deleting a character with a real account have never been tried.
- That a run in Firefox or on a real phone replays to the same result. WebKit, Chromium and Node agree.
- Safari, on a phone and on a Mac, Firefox, and a real gamepad. The checks run in Chromium with touch and gamepads emulated, and in the WebKit of macOS 26.4 no more was tried than that the game loads. The owner tried one real phone and some sessions on 30 December 2026 and wrote no figures down, so frames, heat and thumbs on a phone are not measured. The share sheet of a phone, where a picture is handed over, was not tried.
- How many players the live server carries. Until that is measured, the limits stay at four places in each area and four matches. On an i5-12400F the Arena kept its pace with 16 matches: [operations.md](mmorpg/operations.md).
- The sound by ear. Levels, tuning and clipping were measured from a recording of the running game; nobody has written down how it feels.
- Balance with people. In the Tower bots that play sensibly reach floor 20 or 21 in the middle with each calling, and the callings lie at most 5 % apart ([checks.md](checks.md#rules-alone)). In the Arena each calling wins between 47 and 53 % against each other one ([classes.md](mmorpg/classes.md)). Whether people do the same is unknown. In the bell the bots came up to six floors further than in the other formations.

## Known limits

- If the graphics card resets while the game is still loading, the page has to be reloaded. Later than that, the run pauses and goes on.
- The cluster is a single node, so the site is down while that node is, and what the leaderboard has gained since the last nightly copy is lost with its disk.
- There is no copy of the Open World's database outside the server. The owner decided so on 30 December 2026. If the disk or the database is lost, so are characters, accounts, and whatever of the Tower a player's browser no longer holds.
- **A party of four of the same calling does not earn alike.** Between the best and the worst calling lie 18.9 to 27.7 % of cultivation an hour, where 10 % is the aim; alone and as two they keep to it. What would settle it is a rule about who shares in a kill, and waits for the owner: [classes.md](mmorpg/classes.md#thu-nhập-ở-thế-giới-mở).
- At medium quality the Open World, the Arena and the Tower miss their frames when other programs take more than 70 % of the machine. At low quality all three keep them: [expansion-balance.md](mmorpg/expansion-balance.md).
- The leaderboard proves that a run was played by the rules, not that a person played it: a program that plays well still gets in.

## Next

1. Two ladders in the Arena, one of them for whoever has nothing but an account ([vo-dai-hai-luong.md](mmorpg/vo-dai-hai-luong.md)). `ranked` then opens as a trial ([ranked.md](mmorpg/ranked.md)). The first season of eight weeks begins after at least 30 matches between real people, counted by `scripts/verify/world-matches.mjs` ([seasons.md](mmorpg/seasons.md)).
2. Measure what the live server carries, then raise its limits.
3. Play on more real phones, with a real gamepad, in Safari and in Firefox, then tune difficulty and controls.
4. Listen to it on phone speakers and headphones, then adjust the mix in `src/audio/sounds.ts`.
5. `guild` and `market`, once somebody is on duty for them.
6. Landmarks and hand-painted textures for the Open World wait for pictures or models from the owner. Twelve further pieces of play there are built and stay off behind `WORLD_AREA_PREVIEW` ([operations.md](mmorpg/operations.md)).
7. New models, rigs, clips and effects for the foes and lords of the Tower: [rebuild-plan.md](rebuild-plan.md). The ronin and his flying weapons are in the game ([flying-blades-plan.md](flying-blades-plan.md), [soul-swords-plan.md](soul-swords-plan.md)); the rest of it is not part of the present plan, [plan-tong.md](plan-tong.md).
