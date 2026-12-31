// Rolls that a page asks for in its own code.

import { dropDice } from './animation.js';
import { doc } from './browser.js';
import { MAX_ROLLS } from './data/limits.js';
import { KabidDiceError, calledOff, fail, quietly } from './errors.js';
import { launch } from './launch.js';
import { liveRegion, say } from './live-region.js';
import { colorBlindTint, lookFor } from './looks.js';
import { hush, isHeard, isTold, narrateName, narrateResult } from './narration.js';
import { resultInWords } from './narration-words.js';
import { callPage } from './page-code.js';
import { parsed } from './parse.js';
import { drawerFor } from './random.js';
import { drawResult } from './result.js';
import { checkOption, optionsOf, withPresentNames } from './settings.js';
import { clamp, isFunction } from './util.js';

const MAX_TOLD = 4; // so many rolls thrown at once are read aloud

const openRolls = new Set();
let endCount = 0; // how often everything was cancelled

/**
 * Cancels every roll from code that has not landed.
 */
export function cancelRolls() {
  endCount += 1;
  for (const roll of openRolls) roll.cancel();
}

/**
 * Throws the dice.
 * @param {string|object} notation
 * @param {object} [given] options for this roll
 * @returns {Promise<object>} the result, when the dice have landed
 */
export const roll = (notation, given) => startRolls([{ roll: notation }], given, false);

/**
 * Throws several rolls at once, so that their dice meet. Each may have its own look and its own corner.
 * @param {(string|object)[]} list 1 to 12 rolls
 * @param {object} [given] options for all of them
 * @returns {Promise<object[]>} one result for each roll
 */
export function rollAll(list, given) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_ROLLS) {
    const error = new KabidDiceError(`rollAll() takes a list of 1 to ${MAX_ROLLS} rolls.`, list);
    return quietly(Promise.reject(error));
  }
  const entries = list.map(entry => (typeof entry === 'string' ? { roll: entry } : entry));
  return startRolls(entries, given, true);
}

// Reads one entry of the list: its roll, and its options, which go before those of the call.
function readEntry(entry, options) {
  if (!entry || typeof entry !== 'object') fail('A roll in the list must be text or an object.', entry);
  const present = withPresentNames(entry);
  const job = { parsed: parsed(entry.roll) };
  for (const name of ['look', 'from', 'colorBlind']) {
    job[name] = present[name] === undefined ? options[name] : present[name];
  }
  for (const name of ['look', 'from', 'colorBlind']) checkOption(name, job[name], entry);
  return job;
}

// Sorts the dice of a result into waves. Dice set off by other dice are thrown when those have landed, and so
// are the dice of a choice that waits for others. Without them there is one wave.
function addToWaves(waves, result, job, at, firstIndex) {
  const last = [-1]; // the last wave of each stage
  let before = null;
  result.dice.forEach((die, i) => {
    const isReroll = die.rerolled === undefined && before && before.rerolled && before.sides === die.sides;
    const isSetOff = die.extra || isReroll;
    const stage = die.stage || 0;
    let wave = 0;
    if (isSetOff) wave = before.wave + 1;
    else if (stage) wave = 1 + Math.max(-1, ...last.slice(0, stage).filter(Number.isFinite));
    const index = firstIndex + i;
    waves[wave] = waves[wave] || [];
    waves[wave].push({
      sides: die.sides,
      value: die.value,
      look: lookFor(die.type, job.look),
      tint: job.colorBlind && colorBlindTint(die.type),
      isDropped: !die.kept,
      from: job.from,
      index,
      popsFrom: isSetOff ? before.index : null,
      result: at,
      die: i
    });
    last[stage] = Math.max(wave, last[stage] === undefined ? -1 : last[stage]);
    before = { wave, index, rerolled: die.rerolled, sides: die.sides };
  });
}

// Where the dice go: to the target of the option, or a little above the middle of the window.
function goalFor({ target }, radius, width, height) {
  let x = width / 2;
  let y = height * 0.45;
  if (target && isFunction(target.getBoundingClientRect)) {
    const box = target.getBoundingClientRect();
    x = box.left + box.width / 2;
    y = box.top + box.height / 2;
  } else if (target) {
    if (isFinite(target.x)) ({ x } = target);
    if (isFinite(target.y)) ({ y } = target);
  }
  return {
    x: clamp(x, radius * 1.5, width - radius * 1.5),
    y: clamp(y, radius * 1.5, height - radius * 1.5)
  };
}

/** One call of roll() or rollAll(). Its promise is settled before any callback of the page runs. */
class OpenRoll {
  // `settle` has the resolve and reject of the promise.
  constructor(jobs, results, options, isList, settle) {
    this.jobs = jobs;
    this.results = results;
    this.options = options;
    this.isList = isList;
    this.settle = settle;
    this.state = 'open'; // then done or cancelled
    this.answer = isList ? results : results[0];
    this.waves = [];
    this.left = 0; // dice that have not landed
    results.forEach((result, i) => {
      addToWaves(this.waves, result, jobs[i], i, this.left);
      this.left += result.dice.length;
    });
  }

  // Names the roll and throws the first dice. Read aloud, a roll is named while its dice are in the air, and
  // the message for screen readers would say it twice.
  start() {
    const { jobs, results, options, isList } = this;
    const isAnnounced = !!(doc && doc.body && options.announce);
    const texts = isAnnounced
      ? results.map((result, i) => resultInWords(jobs[i].parsed, result, options.announce))
      : [];
    openRolls.add(this);
    this.isAnnounced = isAnnounced && !isHeard(options);
    this.isNarrated = isTold(options);
    this.text = texts.join('. ');
    if (this.isAnnounced) liveRegion();
    if (this.isNarrated) {
      if (isList) hush();
      else narrateName(jobs[0].parsed, options, this);
    }
    this.throwWave(0);
  }

  // Throws one wave, and the next when all of it has landed.
  throwWave(number) {
    const { waves, options } = this;
    const specs = waves[number];
    const plan = {
      owner: this,
      place: (radius, width, height) => goalFor(options, radius, width, height),
      hasMore: number + 1 < waves.length,
      isChained: number > 0
    };
    let left = specs.length;
    launch(specs, options, plan, i => {
      if (this.state !== 'open') return;
      left -= 1;
      this.land(specs[i]);
      if (!left && this.left && this.state === 'open') this.throwWave(number + 1);
    });
  }

  // A die has landed.
  land({ result, die, index }) {
    const { options, results, isList, answer } = this;
    this.left -= 1;
    const isLast = !this.left;
    const info = Object.assign({ index, left: this.left }, results[result].dice[die]);
    if (isList) info.roll = result;
    if (isLast) this.finish();
    callPage(options.onDie, info);
    if (!isLast) return;
    if (this.state === 'done') callPage(options.onResult, answer);
    openRolls.delete(this);
  }

  // The last die has landed.
  finish() {
    const { jobs, results, options, isList } = this;
    this.state = 'done';
    this.settle.resolve(this.answer);
    if (this.isNarrated) {
      results.slice(0, MAX_TOLD).forEach((result, i) => {
        narrateResult(jobs[i].parsed, result, options, this, isList);
      });
    }
    if (this.isAnnounced) say(this.text, { record: this });
  }

  // Ends it without a result.
  cancel() {
    this.state = 'cancelled';
    openRolls.delete(this);
    dropDice(this);
    if (this.isNarrated) hush();
    this.settle.reject(calledOff(namesOf(this.jobs)));
  }
}

const namesOf = jobs => jobs.map(job => job.parsed.notation).join(', ');

// Draws all numbers and starts the throw.
function startRolls(list, given, isList) {
  return quietly(
    new Promise((resolve, reject) => {
      const before = endCount;
      const options = optionsOf(given);
      const jobs = list.map(entry => readEntry(entry, options));
      const draw = drawerFor(given, options);
      const results = jobs.map(job => drawResult(job.parsed, draw));
      if (before !== endCount) throw calledOff(namesOf(jobs)); // the source of numbers called destroy()
      new OpenRoll(jobs, results, options, isList, { resolve, reject }).start();
    })
  );
}
