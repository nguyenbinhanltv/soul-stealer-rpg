/** The lords of the Tower who hold a dungeon each in the open world. In Vietnamese everything here is what the server says
 * too, from src/world/{runs,lords}.ts (tests/world/lords.test.ts). */
import { area } from '../phrase';

export default area({
  dragon: 'Giao Long (Flood Dragon)',
  dragonPlace: "Vực Giao Long (Dragon's Deep)",
  dragonEntry: 'Clear Điện Vọng Chuông (Hall of the Echoing Bell)',
  dragon_lead: 'Follow the wake, call out where it comes up and where the gap in the flood is.',
  dragon_blade: 'Keep close to its head and strike with all you have when it is spent.',
  dragon_cover: 'Stay near its head and parry the bite for the others.',
  dragonPeril: 'The flood comes twice, and the second gap lies elsewhere.',
  dragonOmen:
    'Nothing reaches the dragon under water. Its wake shows where it comes up. The flood is a wall of water with one gap.',

  /** While nothing reaches him, in the corner where the goal stands. */
  wait: 'Wait for an opening',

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
});
