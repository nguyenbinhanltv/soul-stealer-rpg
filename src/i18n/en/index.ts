/** English. Every other dictionary is measured by this one. `carried` is not in it, because the page carries that itself. */
import { flags } from '../../flags';
import account from './account';
import arena from './arena';
import arms from './arms';
import board from './board';
import choices from './choices';
import common from './common';
import controls from './controls';
import escapes from './escapes';
import fight from './fight';
import foes from './foes';
import gate from './gate';
import gear from './gear';
import gifts from './gifts';
import glossary from './glossary';
import hub from './hub';
import hubLines from './hubLines';
import hunts from './hunts';
import journal from './journal';
import keys from './keys';
import ladders from './ladders';
import tasks from './tasks';
import lobby from './lobby';
import notices from './notices';
import pages from './pages';
import picture from './picture';
import practice from './practice';
import workshops from './workshops';
import ranked from './ranked';
import record from './record';
import relics from './relics';
import run from './run';
import saves from './saves';
import school from './school';
import seasons from './seasons';
import settings from './settings';
import short from './short';
import tales from './tales';
import title from './title';
import towerGate from './towerGate';
import vows from './vows';
import world from './world';
import worldSettings from './worldSettings';

const english = {
  account,
  arena,
  arms,
  board,
  choices,
  common,
  controls,
  escapes,
  fight,
  foes,
  gate,
  gear,
  gifts,
  glossary,
  hub,
  hunts,
  journal,
  keys,
  ladders,
  tasks,
  lobby,
  notices,
  pages,
  picture,
  practice,
  workshops,
  ranked,
  record,
  relics,
  run,
  saves,
  school,
  seasons,
  settings,
  short,
  tales,
  title,
  towerGate,
  vows,
  world,
  worldSettings,
};

/** The same with those lines that are others in the pages of the hub. */
export const underHub: typeof english = {
  ...english,
  ...Object.fromEntries(Object.entries(hubLines).map(([area, lines]) => [area, { ...english[area as keyof typeof hubLines], ...lines }])),
};

export default flags.hub ? underHub : english;
