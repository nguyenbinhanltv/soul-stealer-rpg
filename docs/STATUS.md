# Status

As of 26 December 2026. The vertical slice is complete and live at https://soul-stealer.alandev.io.vn. Later additions are listed in [feature-backlog.md](feature-backlog.md).

## Done

| Part | State |
| --- | --- |
| Models | Twenty-five GLB files, 19.8 MB in total and 8.6 MB on the way to a visitor, almost a third of it once the title stands, checked against `scripts/assets/contract.json`. Twenty-four are built by Blender scripts, among them nine flying weapons in three families and the strokes of a brush; the ronin comes from the workshop of AAA Studio |
| Combat | Move, dash, auto-slash or manual burst, blades that lock on, fly and return in three formations, get a foe each when he holds the throw and points, or form a wheel fed by fervor, a third cut that follows his step, foes that knock over others when they are sent flying, and each family of them undoes one sort of enemy and awakens to a power of its own at the last tier; a slash at the last moment turns a blow aside, sends fire back or takes lightning into the flying blades, a dodge at the last moment slows every enemy, and a dash through one that reels cuts it down; a dash that is held turns into a ride on one of his blades; souls fill the katana until its third cut lets them fly; elites shield others, explode or slip behind the ronin; toads steal souls until someone fells them; spiders hang webs that hold his swords until he cuts them out; ghosts hold him under water until he tears free; a gate lets the drowned out until someone brings it down; bamboo grows out of the pond in the second wave of a zone, falls on a crowd when he cuts it and throws him on when he dashes past; a boat goes round the dais in the first wave of a zone, with souls in lanterns for him to cut down and a ferryman who strikes at whoever comes near; ghost soldiers march across it in the third, tread on friend and foe, and throw spears at whoever moves while they look; in winter heavy blows break holes in the ice, which freeze over again with whoever stands in them, and who falls sealed in ice bursts over the others; in autumn gusts take sides with whoever has them at his back, and leave whirls of leaves that he can send through a crowd; what he does well fills his sword intent, which calls ten thousand swords out of the pond; after the first boss a spirit crane circles above him and strikes down whoever is about to hit him from behind; whoever falls by his own hand stops time for an instant, and the last of a wave gets a moment of its own |
| Souls | Orbs, fervor, blade tiers I to V, merging |
| Progression | Waves without end, each harder than the last, every fifth with a boss: a warden who calls on the season in his second phase, the ronin's own reflection, a dragon that floods the pond, a giant skeleton that reaches everybody from where it stands, and a fox with nine tails who hides among her own shadows, in an order that differs from run to run, each with an entrance of its own and waiting on its knees for a last stroke, after which its soul serves him and comes when One Flash calls; an omen over every zone from wave 11 on; lasting strength for every wave survived, endless ranks, an ordeal by lightning for whoever has risen, four seasons, a blessing out of three lotuses between waves, a bond for every two that are twins, and from wave 9 on a black lotus with an oath that gives and takes, once in a run |
| Book of souls | Thirteen foes and fifteen blades to be turned about in 3D, with a tale, advice and a count of the fallen; foes he has met show what they do, and the others are drawn in ink. Kept in the browser |
| Duels | Anybody in the book he has met, called out alone or in a group of up to fourteen, with the same three blades every time; best time and three marks for each. The marks open four more ways to begin a run |
| Leaderboard | Best run of every player, for all time, for every week of the last year, and for the trial of each of the last 30 days, one run that is the same for everybody. The server plays each run again before it counts. Pages, details of a run, another name, a second device, and the way off it; daily copies: [leaderboard-plan.md](leaderboard-plan.md) |
| Sound | 44 synthesised effects and instruments and a flute that is blown live; music for each season that follows how hot the fight is, and a theme for each lord; volumes of their own for music and effects |
| Interface | HUD, touch controls, gamepads with their own key caps and vibration, pause, settings that are kept, with keys of his own and warnings in yellow for the colour-blind, arrows at the edge for whoever strikes from beyond it, who felled him and who hurt him most, an inspector for what a frame costs and what goes on in the fight, and a picture mode that paints the moment in ink or as a woodblock print and saves it |
| Delivery | A push to `main` builds and tests the image, and Argo CD rolls it out: [DEPLOYMENT.md](DEPLOYMENT.md) |

An independent review before release reported 15 faults. All of them have been dealt with.

## Not verified

- That a run in Firefox or on a real phone replays to the same result. WebKit, Chromium and Node agree.
- Real phones, iOS Safari and Firefox. Only Chromium on an Apple M1 was tested, and in the WebKit of macOS 26.4 no more than that the game loads, with touch and gamepads emulated. The share sheet of a phone, where a picture is handed over, was not tried either.
- The sound by ear. Levels, tuning and clipping were measured from a recording of the running game; nobody has judged how it feels.
- Balance with people. Bots that play sensibly fall between waves 10 and 32, half of them by wave 20. In the bell they come up to six waves further than in the other formations; whether people do is unknown.

## Known limits

- If the graphics card resets while the game is still loading, the page has to be reloaded. Later than that, the run pauses and goes on.
- The cluster is a single node, so the site is down while that node is, and what the leaderboard has gained since the last nightly copy is lost with its disk.
- The leaderboard proves that a run was played by the rules, not that a person played it: a program that plays well still gets in.

## Next

1. Play on a real phone, then tune difficulty and controls.
2. Listen to it on phone speakers and headphones, then adjust the mix in `src/audio/sounds.ts`.
3. New models, rigs, clips and effects, the ronin first: [rebuild-plan.md](rebuild-plan.md). He is in the game with all thirty clips, and so are his flying weapons ([flying-blades-plan.md](flying-blades-plan.md)), whose next look has begun: [soul-swords-plan.md](soul-swords-plan.md). His other effects come next, then the enemies.
