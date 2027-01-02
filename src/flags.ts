/**
 * What is built, and whether it is open to every player. A switch opens for everybody by changing its default here. Until
 * then `?try=clips` in the address, with commas between several, turns it on for this tab. The tab remembers it
 * across a reload, and an empty `?try=` forgets it. `?try=-clips` shuts one that is open, to see the game as it was before.
 * All of them are read once, so nothing changes halfway through.
 */
export const DEFAULTS = {
  /** The choice of a language. It then holds for every text that is in the dictionaries. */
  languages: true,
  /** The lobby in place of the title, and the pages of the tower in the frame that all modes share, with the six groups
   * they stand in, in the open world too. Not in the desktop build: its engine has no answer to the commands of the pages yet. */
  hub: import.meta.env.VITE_DESKTOP !== '1',
  /** Longer words with more accents, to see what does not fit. It does nothing in a build. */
  pseudo: false,
  /** In the open world everybody moves as one does oneself: legs and torso apart, and feet that stay on the ground. */
  footwork: true,
  /** Light from the sky of the season, mist on the ground, and stone, wood, earth and snow that are drawn as such. */
  scenery: true,
  /**
   * Võ phu and Trận sư guard, dash, call, die and greet in ways of their own. Without it they do these as the ronin does.
   * All three stand ready near a foe, walk, sprint and turn on the spot, the ronin in the Tower as well, for which the page
   * fetches bearing.glb. Being thrown down and shaken is not behind it: that is seen wherever the server has `falls`.
   */
  clips: true,
  /** The Tower on the account: what was reached there is on every device, and its runs bring ash to the open world. */
  tower: true,
  /** Q, E, R and F are the four skills in every mode, and the open world has keys of its own for its pages. It belongs with
   * the feature `skills` of the server, so that nobody has to change his habits twice. */
  keys: true,
  /** A blow in the open world is felt: the two whom it concerns keep their pose for a moment, its trace is brightest when it lands,
   * the weapon is heard as it is swung, and the view gives a little for one's own. */
  feel: true,
  /** One's own blows and skills are drawn in layers: dark, a flash of a few frames, a line through whoever is struck and an outline
   * of light on him, then only what is torn loose and written on the ground. See worldBlows.ts for the three blows and
   * worldDepths.ts for the skills. It is best seen together with `feel`. */
  layers: true,
  /** The same for one's own three blows and Q, E, R and F in the Tower, see vfx/layered.ts. */
  tower_layers: true,
  /** Whoever is felled in the open world is seen to fall and to burn away, and leaves ash. Without it he is gone in the picture after the blow. */
  felled: true,
  /** What the fists of the player's own move is dust, stone and breath with weight in it, wherever his blows are drawn in layers, see
   * worldHeavy.ts. The pictures for it are fetched only then. */
  fist_real: true,
  /** The circles of the player's own array master are cut into the ground, with stones that stand up out of it, and what she writes is ink that
   * flows, see worldArrays.ts. The pictures for it are fetched only then. */
  seal_real: true,
  /** In every mode one's own blows and skills of fists and of the brush get a breath before them and a flash as they land, some of it high
   * above the ground, and whoever fights so holds his pose before a blow and after it. Every Q looks like what goes with it, the one of the open
   * world and the former one alike. What a rival does is drawn as before. See worldShine.ts.
   * It needs `layers`, and in the Tower `tower_layers`. */
  shine: true,
  /** The six new figures: a man and a woman for each calling, and the choice between them. Without it everybody is drawn as before. */
  figures: true,
  /** Whom he sets out as in the Tower. It only hides the choice: the rules know every calling with it or without. */
  tower_classes: true,
  /** Tầng Kiếp: whoever has come far enough may swear one to three hard rules before he sets out in the Tower, and the board has boards of
   * its own for that. It hides the choice and those boards: the rules, the tapes and the server know it with it or without. */
  ordeal: true,
  /** The end of a run in the Tower says how to get away from the blow that felled him, and the swordsman may cross swords with whoever dealt it. */
  escapes: true,
  /** In the Tower a heavy blow is heard by what is drawn on the ground for it, and is loudest as it lands. Without it they all share one sound. */
  tells: true,
  /** In the Tower whoever is out of breath after his blow, and takes a third more, has a mark around him that runs down with his opening. */
  winded: true,
  /** In the Tower whoever shields the others carries a banner of gold on his back, which stands over the crowd. */
  banner: true,
  /** In the Tower the moon lights the stones around whoever plays when a storm or an eclipse has made the ground as dark as he is. */
  moonlit: true,
  /** In the Tower lightning, spears, bursting cores and the figures of the lords are heard coming, and a leap is loudest as it lands and not as it starts. */
  overhead: true,
  /** In the Tower a fight that was stopped goes on once there is a hand on the controls again, or after a second and a half. */
  regrip: true,
  /** In the Tower a lotus says which pair of blessings it is a step towards, and how far he has come with it. Without it only the last step is told. */
  pairs: true,
  /** In the Tower a line under the health of a lord shows how near he is to reeling. */
  reels: true,
  /** In the Tower the sign on the ground tells whether a blow has broken an attack off, and so does the sound of it. */
  foils: true,
  /** In the Tower every lord he has felled in this run leaves a light on the pond. */
  lamps: true,
  /** In the Tower health that comes back to him is seen on him and on his bar, and heard. */
  mends: true,
  /** In the Tower a lotus says how much its blessing gives, and his page how much those he has do. */
  amounts: true,
  /** In the Tower a ring round his face says how high his fervor is, and he is told once what it does for him. */
  heat: true,
  /** In the Tower the sign of a blow that sends out a ring shows how far the ring will run. */
  swells: true,
  /** In the Tower a round sign at the edge of the picture shows the way to the great bell when it is time to strike it, and to the boat of the dead. */
  beckons: true,
  /** In the Tower the middle of a lord's bar lights up before he roars and changes, and it is told that nothing touches him meanwhile. */
  midway: true,
  /** In the Tower the swordsman too is told why E and R do nothing yet, and for every calling a skill that is not ready answers with a dull knock. */
  refusals: true,
  /** In the open world the ground is turf with an edge of ink, bare soil, and trails that are seen as trails. It needs `scenery`. */
  terrain: true,
  /** No crown of leaves stands between the camera and the hero, or a foe close to him: it comes off in a breath, and its shadow stays. What
   * else is in the way is seen through. It needs `scenery`. */
  sightline: true,
  /** In spring, summer and autumn that turf is a wash of ink in whole patches, and no longer strokes, pebbles and leaves all over, and a trail through snow is one stroke. It needs `terrain`. */
  calm: true,
  /** Crowns of leaves in the Open World are masses of ink in three tones, light above and dark below, and no longer lime, orange and candy pink. It needs `scenery`. */
  massed: true,
  /** The pool round the floor of the Tower is ink in every season: nothing in it is as light as the stones one fights on. It needs `scenery`. */
  inkpool: true,
  /** The worn ground of autumn is bleached straw and the snow is white, so that whoever fights on them stands dark before them. It needs `scenery` and `calm`. */
  bleached: true,
  /** In spring and summer the turf lies as a few large shapes of ink on pale ground. It needs `scenery`, `calm` and `bleached`. */
  inkland: true,
  /** What has faded before the player leaves nothing behind: no lit pane of a lantern and no bare boughs. The lilies of the dock lie on the water. It needs `sightline`. */
  cleared: true,
  /** The floor of the Tower is swept: one pale stone to its very edge with joints of ink, and no moss. The roofs of the lanterns round it are dark and only their windows shine. It needs `scenery`. */
  swept: true,
  /** The floor of the arena has a border of pale stone that is seen from afar, signs cut into it, and the light of the moon between the two
   * who fight. It needs `scenery`. */
  ring: true,
  /** Beyond the border of the arena it is night, and around a fight with a lord of the Tower it grows dark, so that the two who fight are
   * what one sees. In the arena it needs `ring`. */
  nightfall: true,
  /** Shallow water shows what lies under it, and that of autumn is cool under its red sky. It needs `scenery`. */
  shallows: true,
  /** The way over the frozen water is made of plates of broken ice, and along its banks lie those that the ice has pushed up. It needs
   * `scenery`. */
  floes: true,
  /** Wet ground with stones in it and a line of foam lies over the edge of every water of the open world. It needs `scenery`. */
  banks: true,
  /** In autumn what the low sun does not reach is blue instead of orange. Leaves and petals have fallen on the ground of the open world. */
  dusk: true,
  /** In the Tower the pond shows the moon or the sun as a disc that ripples cut into strips, not as a stain. It needs `scenery`. */
  moonpath: true,
  /** Around the arena: banners with a sign on them, bare ice along the border, and ridges and a moon once the camera comes down. It needs `ring`. */
  outskirts: true,
  /** The inside of a cherry is its shade and no longer as pink as its flowers, which are paler towards the sky. It needs `scenery`. */
  blossoms: true,
  /** The great bell stands on laid stones with a lotus carved into them, and no longer on a plain round. */
  plinth: true,
  /** The stones in the middle can be made out under the flood of the dragon. It needs `scenery`. */
  drowned: true,
  /** Ash of the kiln lies on the bricks of its yard, so that a red warning stands out from them. */
  ashen: true,
  /** The waters of the open world mirror a sky of their season, with the moon on them. It needs `moonpath`. */
  moonwater: true,
  /** The stones of the Arena show the strokes of the chisel, and edges that are worn pale. It needs `arenaline`. */
  hewn: true,
  /** Only a narrow round of the floor of the Arena is light, where the two fight, and the night around it is deeper. It needs `nightfall`. */
  spotlit: true,
  /** The boulders round the pond of the Tower have bare ridges, dark grooves and wet feet. It needs `scenery`. */
  ridges: true,
  /** Where two seasons of the open world meet, petals and leaves lie in one bed. It needs `dusk`. */
  drifts: true,
  /** The compass of the open world shows land and water under its trails, and which way one looks. */
  chart: true,
  /** Third cuts and broken ground stay on the floor of the arena for some seconds. It needs `scenery`. */
  gouges: true,
  /** Rocks of the open world and around the arena are split blocks that lean on each other. It needs `scenery`. */
  crags: true,
  /** In the Tower the blows of foes and lords leave their own stroke in the air and their own mark on the ground. */
  savage: true,
  /** Whoever is played stands in more light than the ground, and his backlight comes from above only. See actors/limelight.ts. */
  limelight: true,
} satisfies Record<string, boolean>;

export type Flag = keyof typeof DEFAULTS;
export type Flags = Record<Flag, boolean>;

const KEPT = 'hon-kiem.try';

export const flagsFor = (names: string): Flags => {
  const asked = names.split(',').map((name) => name.trim());
  return Object.fromEntries(Object.entries(DEFAULTS).map(([name, open]) => [name, asked.includes(open ? '-' + name : name) ? !open : open])) as Flags;
};

/** The names in the address, or else those this tab was opened with. */
function asked(): string {
  const names = new URLSearchParams(globalThis.location?.search ?? '').get('try');
  try {
    if (names === null) return sessionStorage.getItem(KEPT) ?? '';
    if (names) sessionStorage.setItem(KEPT, names);
    else sessionStorage.removeItem(KEPT);
  } catch {
    // Without storage they last until the page is left.
  }
  return names ?? '';
}

export const flags: Readonly<Flags> = flagsFor(asked());
/** Accounts are a matter of the open world, and a page without that has none. */
export const accountTower = import.meta.env.VITE_WORLD === '1' && flags.tower;
