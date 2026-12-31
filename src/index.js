// The public side of the kit: the object KabidDice, the same functions by name, and the start by a script
// tag.

import { skip } from './auto-queue.js';
import { doc, root } from './browser.js';
import { configure, destroy, inspect } from './configure.js';
import { DAMAGE_TYPES } from './data/damage-types.js';
import { SIDES } from './data/limits.js';
import { die } from './die.js';
import { KabidDiceError } from './errors.js';
import { find } from './find.js';
import { looks } from './look-list.js';
import { hush, sayAgain } from './narration.js';
import { parse } from './parse.js';
import { restore } from './restore.js';
import { roll, rollAll } from './roll.js';
import { scan } from './scan.js';
import { average, max, min } from './statistics.js';
import { addVoice } from './voice-recording.js';
import { wraps } from './wraps.js';

/** The version, which the build takes from package.json. */
export const version = VERSION;

const KabidDice = {
  version,
  sides: SIDES.slice(),
  types: DAMAGE_TYPES.slice(),
  Error: KabidDiceError,
  roll,
  rollAll,
  parse,
  average,
  min,
  max,
  find,
  scan,
  restore,
  configure,
  looks,
  wraps,
  die,
  skip,
  addVoice,
  sayAgain,
  hush,
  inspect,
  destroy
};

// Scans once the page is ready. That waits for the scripts after this one and for the rest of its own file,
// which may bring a look or the voice.
function scanWhenReady({ scan: target, mode }) {
  let hasBegun = false;
  const begin = () => {
    if (hasBegun) return;
    hasBegun = true;
    scan(target || null, mode ? { mode } : {});
  };
  if (doc.readyState === 'complete') {
    setTimeout(begin);
    return;
  }
  doc.addEventListener('DOMContentLoaded', begin, { once: true });
  root.addEventListener('load', begin, { once: true });
}

// <script src="kabid-dice.js" data-scan="main" data-mode="click"> needs no other script.
function startFromTag({ dataset }) {
  if (!dataset) return;
  const { colorBlind = dataset.colourBlind } = dataset;
  if (colorBlind !== undefined) configure({ colorBlind: colorBlind !== 'false' });
  if (dataset.scan !== undefined) scanWhenReady(dataset);
}

if (doc && doc.currentScript) startFromTag(doc.currentScript);

export {
  addVoice,
  average,
  configure,
  destroy,
  die,
  find,
  hush,
  inspect,
  looks,
  max,
  min,
  parse,
  restore,
  roll,
  rollAll,
  sayAgain,
  scan,
  skip,
  wraps
};
export default KabidDice;
