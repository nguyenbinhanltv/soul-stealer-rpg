/** The lords of the Tower who hold a dungeon each in the open world. In Vietnamese everything here is what the server says
 * too, from src/world/{runs,lords}.ts (tests/world/lords.test.ts). */
import { area } from '../phrase';

export default area({
  dragon: 'Giao Long (Flood Dragon)',
  dragonPlace: "Vực Rồng (Dragon's Deep)",
  dragonEntry: 'Clear Điện Vọng Chuông (Hall of the Echoing Bell)',
  dragon_lead: 'Follow the wake, call out where it comes up and where the gap in the flood is.',
  dragon_blade: 'Keep close to its head and strike with all you have when it is spent.',
  dragon_cover: 'Stay near its head and parry the bite for the others.',
  dragonPeril: 'The flood comes twice, and the second gap lies elsewhere.',
  dragonOmen:
    'Nothing reaches the dragon under water. Its wake shows where it comes up. The flood is a wall of water with one gap.',

  giant: 'Vạn Cốt (Ten Thousand Bones)',
  giantPlace: 'Đồi Xương (Bone Hill)',
  giantEntry: "Clear Vực Rồng (Dragon's Deep)",
  giant_lead: 'Stand away from him and draw his hands to where nobody is.',
  giant_blade: 'Strike the hand that has just struck, before it is drawn back.',
  giant_cover: 'Parry the falling hand and the sweeping arm for the others.',
  giantPeril: 'The open hand closes once more before it is drawn back.',
  giantOmen: 'He never leaves his place, and nothing reaches him there. Only the hand that has just struck lies open, until it is drawn back.',

  fox: 'Cửu Vĩ Hồ (Nine-Tailed Fox)',
  foxPlace: 'Động Hồ Ly (Fox Cave)',
  foxEntry: 'Clear Đồi Xương (Bone Hill)',
  fox_lead: 'Look at the water for the real one, and call out where she sits.',
  fox_blade: 'Strike with all you have while she reels or pants.',
  fox_cover: 'Stay near her and parry the pounce for the others.',
  foxPeril: 'The mist comes down a second time in the maze, and they change places.',
  foxOmen:
    'She fades into the mist and comes back several times over, and Auto attack stops. Only the real one is mirrored in the water. Whoever cuts a shadow has its fire under his feet.',

  /** While nothing reaches him, in the corner where the goal stands. */
  wait: 'Wait for an opening',
  /** At a door with more than one fight behind it. */
  kept: { one: 'Each lord who falls is kept for {n} hour.', other: 'Each lord who falls is kept for {n} hours.' },
  /** What a fight pays, and what for. */
  earn: 'Strike at every opening or parry, all through the fight, to earn {xp} cultivation · {ash} ash.',
  leave: 'You give up the fight with {boss} and what you earned in it.',
  leaveKept: 'Your last checkpoint stays, and your companions can fight on.',
  leaveOn: 'Your companions can fight on.',

  dragonWater: 'Watch the water: its wake shows where it comes up.',
  dragonSwims: 'It circles the court. Go after its head, or wait for it.',
  dragonBites: 'Parry the bite or dodge it.',
  dragonOpen: 'Its head lies there. Strike!',
  dragonCoils: 'It is winding round the court. Do not stand on its body.',
  dragonRolls: 'Get off its body. Inside or outside of the ring is safe.',
  dragonDives: 'Nothing reaches it under water. Follow the wake.',
  dragonBursts: 'It is about to come up. Leave the red circle!',
  dragonSpent: 'It is spent. Strike!',
  dragonRoars: 'Giao Long (Flood Dragon) is furious. Strike while it roars.',
  dragonCalls: 'It is about to call the flood. Look for the gap.',
  dragonFlood: 'Into the gap, or dash through the flood.',

  giantWaits: 'He never leaves his place. Wait for his hand to come down.',
  giantPalm: 'His hand comes down. Parry it, or leave the red circle.',
  giantDig: 'His hand comes up from below. Leave the red circle!',
  giantSweep: 'His arm sweeps across. Parry it, or dash through.',
  giantClap: 'His hands are about to clap. Leave the red strip!',
  giantGnaw: 'He bends down to bite. Parry, or step back.',
  giantOpen: 'His hand lies there. Strike!',
  giantBites: 'His head lies there. Strike!',
  giantShuts: 'His hand closes! Parry, or step back.',
  giantRoars: 'Vạn Cốt (Ten Thousand Bones) is furious. One blow brings the next.',
  giantCalls: 'He calls the bones out of the ground.',
  giantCage: 'The cage of ribs is closing. Leave through the gap.',
  giantBows: 'He is spent and his head hangs down. Strike!',

  foxCircles: 'She trots round you. Keep close and strike.',
  foxCrouches: 'She is about to pounce. Parry, or leave the red circle.',
  foxLashes: 'The tail that lights up first falls first. Step to where one has just fallen.',
  foxFires: 'Her fires go where you stood. Keep moving!',
  foxOpen: 'She is out of breath. Strike!',
  foxVeils: 'She is about to fade into the mist.',
  foxHides: 'Only the real one is mirrored in the water. Strike her yourself!',
  foxBurns: 'That was a shadow! Leave the fire under your feet.',
  foxLeaps: 'They leap at you one by one. Parry, or leave the red strip.',
  foxFound: 'That is the real one! She reels. Strike!',
  foxRoars: 'Cửu Vĩ Hồ (Nine-Tailed Fox) is furious, and casts more shadows.',
});
