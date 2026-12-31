// The settings of the page, the state for tests, and the way back to a page without the kit.

import { clearTable, table } from './table.js';
import { stopQueue } from './auto-queue.js';
import { doc } from './browser.js';
import { forgetDice, repaintDice } from './die.js';
import { removeLiveRegion } from './live-region.js';
import { LOOKS, addLooks, replaceLooks } from './looks.js';
import { endNarration, hush, isSpeaking } from './narration.js';
import { readTop } from './poses.js';
import { renewSharedDrawer } from './random.js';
import { allRolls, settleRecords } from './records.js';
import { restore } from './restore.js';
import { cancelRolls } from './roll.js';
import { optionsOf, publicSettings, replaceSettings, settings } from './settings.js';
import { sidesOf, traitsOf } from './solids.js';
import { closeAudio } from './sound.js';
import { closeStage, stage } from './stage.js';
import { removeStyles } from './styles.js';
import { forgetDecoded, hasVoice } from './voice-recording.js';

/**
 * Sets the defaults for every later call. Everything is checked before anything changes, so a mistake leaves
 * the settings and the looks as they were.
 * @param {object} [given] options, and `looks` for looks of the page's own
 * @returns {object} the settings now in force
 */
export function configure(given) {
  const looksBefore = Object.assign({}, LOOKS);
  const { looks, ...options } = given || {};
  let next;
  try {
    if (looks !== undefined) addLooks(looks);
    next = optionsOf(options);
  } catch (error) {
    replaceLooks(looksBefore);
    throw error;
  }
  const hasNewColors = next.colorBlind !== settings.colorBlind;
  replaceSettings(next);
  if (doc && hasNewColors) {
    for (const roll of allRolls()) roll.repaintDice();
    repaintDice();
  }
  if (settings.narrate === 'off' && !settings.captions) hush();
  if (options.seed !== undefined || options.random !== undefined) renewSharedDrawer();
  return publicSettings();
}

/**
 * Restores all text, resets the settings and removes the canvas, the styles and every listener.
 */
export function destroy() {
  if (doc) {
    cancelRolls();
    restore();
    stopQueue();
    // Small dice in elements the page has thrown away may still wait for these.
    for (const { onRemoved } of table.dice) if (onRemoved) onRemoved();
    table.dice = [];
    clearTable();
    closeStage();
    removeLiveRegion();
    forgetDice();
    removeStyles();
    endNarration();
    forgetDecoded();
    closeAudio();
  }
  replaceLooks();
  replaceSettings();
  renewSharedDrawer();
}

/**
 * What is on screen: the renderer in use, the number of rolls in text and each moving die.
 * @returns {object}
 */
export function inspect() {
  if (doc) settleRecords();
  const renderer = stage && (stage.renderer ? 'webgl' : '2d');
  return {
    renderer,
    contextLost: !!(stage && stage.isLost),
    groups: allRolls().length,
    voice: hasVoice(),
    talking: isSpeaking(),
    dice: table.dice.map(die => ({
      sides: sidesOf(die.kind),
      value: die.value,
      showing: readTop(die.kind, die.turn),
      resting: die.isStill,
      dropped: !!die.isDropped,
      x: die.x,
      y: die.y,
      radius: die.radius * traitsOf(die.kind).scale
    }))
  };
}
