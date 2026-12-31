// One roll in the text: its throws, its state and what the page is told about it.
//
// A round is one filling of all its dice: open from the first throw until every die has a number, then done,
// or cancelled by reset, restore, destroy or removal. It carries its own waiting promises. Every die in the
// air knows its round (its flight), so whatever comes in late from a cancelled round finds nothing to do.
//
// When a round is done, its state changes, its promises are settled and the message is queued. Only then does
// code of the page run, one event after another. A throw that such code starts is a new round.

import { dropDice, finishNow } from './animation.js';
import { mayMove, park, unqueue, unwatch, watch } from './auto-queue.js';
import { root } from './browser.js';
import { rollChain } from './dice-chains.js';
import { calledOff, fail, quietly } from './errors.js';
import { isWithoutMotion, launch, longestThrow } from './launch.js';
import { say, unsay } from './live-region.js';
import { colorBlindTint } from './looks.js';
import { hush, isHeard, isTelling, isTold, narrateName, narrateNumber, narrateResult } from './narration.js';
import { resultInWords } from './narration-words.js';
import { isOnScreen } from './on-screen.js';
import { callPage, sendEvent } from './page-code.js';
import { restoreRolls } from './restore.js';
import { resultOf } from './result.js';
import { RollMarkup, isSet, sumOfKept, unitName } from './roll-markup.js';
import { optionsOf, wantsColorBlind } from './settings.js';
import { keptOf } from './terms.js';
import { clamp, sumBy } from './util.js';

/** One roll in the text. */
export class TextRoll {
  /**
   * @param {object} match as findRolls() gives it, with the whole `text` it was found in
   * @param {object} options those of the scan
   * @param {function(number): number} draw
   * @param {object} [given] the options as the page gave them. They are read again for every throw.
   */
  constructor(match, options, draw, given) {
    this.parsed = match.parsed;
    this.options = options;
    this.draw = draw;
    this.given = given;
    this.isManual = options.mode === 'manual';
    this.isToRoll = options.mode === 'auto'; // by itself
    this.isGone = false; // restored
    this.round = null;
    this.result = null; // of the last round that was done
    this.sum = 0; // its total, kept apart: the page gets the result and may change it
    this.clearCount = 0; // how often it was cancelled
    this.news = []; // what the page is still to be told
    this.isTellingPage = false;
    this.record = null; // the text it stands in
    this.markup = new RollMarkup(match, options);
    this.element = this.markup.element;
    this.units = this.markup.units;
    this.group = this.makeGroup(match.source);
    this.onClick = event => this.press(event);
    this.element.addEventListener('click', this.onClick);
    this.paint();
  }

  // What the page gets for this roll.
  makeGroup(source) {
    const roll = this;
    return {
      element: this.element,
      notation: this.parsed.notation,
      source,
      mode: this.options.mode,
      get result() {
        return roll.left() ? null : roll.result;
      },
      get left() {
        return roll.left();
      },
      roll: () => quietly(new Promise((resolve, reject) => roll.join(resolve, reject))),
      reset() {
        roll.reset();
        return roll.group;
      },
      restore() {
        restoreRolls([roll]);
      }
    };
  }

  /** How many dice have no number yet, also when many share one small die. */
  left() {
    return sumBy(this.units, unit => (isSet(unit) ? 0 : unit.count));
  }

  // Are any of its dice in the air?
  isMoving() {
    return this.units.some(({ flight }) => flight);
  }

  /** Is it on the page and on screen? */
  isSeen() {
    return !this.isGone && isOnScreen(this.element);
  }

  /** Is it still to roll by itself? */
  isWaiting() {
    return this.isToRoll && !this.isGone;
  }

  /** Paints all of it. */
  paint() {
    this.markup.paint(wantsColorBlind(this.given), {
      left: this.left(),
      isMoving: this.isMoving(),
      sum: this.sum
    });
  }

  /** Paints the dice again, after the setting colorBlind has changed. */
  repaintDice() {
    for (const unit of this.units) this.markup.paintUnit(unit, wantsColorBlind(this.given));
  }

  // Tells the page some news, in order. Code of the page that calls back in adds to the end of the list.
  tellPage(news) {
    this.news.push(...news);
    if (this.isTellingPage) return;
    this.isTellingPage = true;
    try {
      while (this.news.length) {
        if (!this.element.isConnected) {
          this.callOff(); // taken out of the page meanwhile
          return;
        }
        this.news.shift()();
      }
    } finally {
      this.isTellingPage = false;
    }
  }

  // News: an event, and then the callback of the option.
  newsOf(type, detail, callback) {
    const init = { bubbles: true, composed: true, detail };
    return [
      () => sendEvent(this.element, new root.CustomEvent('kabiddice:' + type, init)),
      () => callPage(callback, detail, this.group)
    ];
  }

  // Works out the result once every die has a number.
  finishRound(round) {
    const { parsed, units } = this;
    const terms = parsed.terms.filter(({ kind }) => kind === 'dice');
    const unitsOf = term => units.filter(unit => unit.term === term);
    const rolled = terms.map(term =>
      unitsOf(term).flatMap(({ chains, values }) => (parsed.tree ? chains : values))
    );
    const result = resultOf(parsed, rolled);
    if (parsed.tree) {
      terms.forEach((term, i) => {
        let at = 0;
        for (const unit of unitsOf(term)) {
          unit.kept = result.marks[i].slice(at, at + unit.count);
          at += unit.count;
        }
      });
    }
    this.result = result;
    this.sum = result.total;
    round.state = 'done';
    return result;
  }

  // A die has landed, or many that share one. `how` is as in throwUnits().
  land(unit, flight, how, isStill) {
    if (unit.flight !== flight) return;
    if (!this.element.isConnected) {
      this.callOff();
      return;
    }
    const { round, values, chains } = flight;
    unit.flight = null;
    unit.values = values;
    unit.chains = chains;
    if (!isStill) unit.button.dataset.new = '';
    const left = this.left();
    const result = left ? null : this.finishRound(round);
    this.paint();
    if (result) for (const { resolve } of round.waiters.splice(0)) resolve(result);
    this.tellReader(unit, result, round, how, left);
    const { onDie, onResult } = this.options;
    const { sides, type } = unit.term;
    const news = values.flatMap(value =>
      this.newsOf('die', { sides, value, type: type || null, left }, onDie)
    );
    if (result) news.push(...this.newsOf('result', result, onResult));
    this.tellPage(news);
  }

  // Tells the reader what a die or the whole roll shows: by the voice, or by a message for screen readers.
  tellReader(unit, result, round, how, left) {
    const { parsed } = this;
    const { announce } = this.options;
    const now = optionsOf(this.given);
    const isAuto = how === 'auto';
    const isOne = how === 'one';
    if (isTold(now)) {
      if (result) narrateResult(parsed, result, now, round, isAuto);
      else if (isOne && now.narrate !== 'total') narrateNumber(sumOfKept(unit.values, null), now, round);
    }
    if (isHeard(now) || !announce) return;
    const from = { key: this.element, record: round, isSeen: () => this.isSeen() };
    if (result) say(resultInWords(parsed, result, announce), from, isAuto);
    else if (isOne) {
      const { term, count, values } = unit;
      const sum = sumOfKept(values, count > 1 && term.keep ? keptOf(term, values) : null);
      const text = unitName(unit) + ' rolled ' + sum + ', ' + left + ' left';
      say(text, Object.assign(from, { isStep: true }));
    }
  }

  // Ends the round without a result. Runs no code of the page: the browser tells promises afterwards.
  cancel() {
    const { round } = this;
    this.round = null;
    this.clearCount += 1;
    this.news = [];
    for (const unit of this.units) unit.flight = null;
    dropDice(this);
    unsay(this.element);
    if (!round) return;
    if (isTelling() && round.state === 'open') hush();
    round.state = 'cancelled';
    for (const { reject } of round.waiters.splice(0)) reject(calledOff(this.parsed.notation));
  }

  // Cancels and shows it.
  callOff() {
    this.cancel();
    this.paint();
  }

  // Draws the numbers for some small dice. The source of numbers may be code of the page.
  drawValues(units) {
    const { draw } = this;
    if (!this.parsed.tree) {
      return units.map(({ count, term }) => ({
        values: Array.from({ length: count }, () => draw(term.sides)),
        chains: null
      }));
    }
    return units.map(({ count, term }) => {
      const chains = Array.from({ length: count }, () => rollChain(term.pool, draw));
      return { values: chains.map(({ sum }) => sum), chains };
    });
  }

  // The dice of a flight for launch(). In the long notation each die of a chain is thrown.
  specsOf(unit, kept, isColorBlind) {
    const { term, look, button, siblings, count, flight } = unit;
    const base = {
      sides: term.sides,
      look,
      tint: isColorBlind && colorBlindTint(term.type),
      slot: button,
      unit,
      flight
    };
    if (flight.chains) {
      return flight.chains.flatMap(({ rolls }) =>
        rolls.map(({ value, gone }) => ({ ...base, value, isDropped: !!gone }))
      );
    }
    return flight.values.map((value, i) => ({
      ...base,
      value,
      isDropped: !!kept && !kept[count > 1 ? i : siblings.indexOf(unit)]
    }));
  }

  // Throws some of the dice. `how` is “one” die pressed, “all” at once or “auto”. With isStill there is no
  // motion.
  throwUnits(units, how, isStill, waiter) {
    const now = optionsOf(this.given);
    const { clearCount } = this;
    const drawn = this.drawValues(units);
    if (this.clearCount !== clearCount) {
      // The source of numbers has cleared this roll while it was asked.
      if (waiter) throw calledOff(this.parsed.notation);
      return;
    }
    const hasNoMotion = isStill || isWithoutMotion(now);
    if (hasNoMotion) now.motion = 'none';
    if (!this.round || this.round.state !== 'open') this.round = { state: 'open', waiters: [] };
    const { round } = this;
    if (waiter) round.waiters.push(waiter);
    units.forEach((unit, i) => {
      const { values, chains } = drawn[i];
      unit.flight = { round, values, chains, pending: 0 };
      unit.values = null;
      unit.kept = null;
      delete unit.button.dataset.new;
    });
    const isWhole = units.length === this.units.length;
    const specs = units.flatMap(unit => {
      const { term, siblings, flight } = unit;
      const hasDropped = isWhole && term.keep;
      const kept = hasDropped
        ? keptOf(
            term,
            siblings.flatMap(other => other.flight.values)
          )
        : null;
      const own = this.specsOf(unit, kept, now.colorBlind);
      flight.pending = own.length;
      return own;
    });
    this.paint();
    // The dice of an automatic roll come one roll after another: those are named with their result.
    if (how !== 'auto' && isWhole && isTold(now)) narrateName(this.parsed, now, round);
    const plan = {
      owner: this,
      isText: true,
      isAuto: how === 'auto',
      onRemoved: () => {
        if (specs.some(({ unit, flight }) => unit.flight === flight)) this.callOff();
      },
      place: (radius, width, height) => goalBeside(units, specs.length, radius, width, height)
    };
    launch(specs, now, plan, i => {
      const { unit, flight } = specs[i];
      flight.pending -= 1;
      if (!flight.pending) this.land(unit, flight, how, hasNoMotion);
    });
  }

  // A small die was pressed. Pressing again while the dice move skips the wait.
  press(event) {
    const unit = this.units.find(({ button }) => button.contains(event.target));
    if (!unit) return;
    event.preventDefault();
    if (this.isManual ? unit.flight : this.isMoving()) {
      finishNow(({ owner }) => owner === this);
      return;
    }
    this.stopWaiting();
    if (this.isManual) this.throwUnits([unit], 'one', false);
    else this.throwUnits(this.units, 'all', false);
  }

  // From now on it does not roll by itself.
  stopWaiting() {
    this.isToRoll = false;
    unwatch(this);
  }

  // Rolls every die, or joins the round that is open and throws the dice nobody has thrown yet.
  join(resolve, reject) {
    if (this.isGone || !this.element.isConnected) {
      fail('This roll is no longer in the text.', this.parsed.notation);
    }
    const waiter = { resolve, reject };
    const isOpen = this.round && this.round.state === 'open';
    const rest = isOpen ? this.units.filter(unit => !isSet(unit) && !unit.flight) : this.units;
    this.stopWaiting();
    if (rest.length) this.throwUnits(rest, 'all', false, waiter);
    else this.round.waiters.push(waiter);
  }

  /** Takes all numbers away. */
  reset() {
    if (this.isGone) return;
    this.cancel();
    for (const unit of this.units) {
      unit.values = null;
      delete unit.button.dataset.new;
    }
    this.paint();
    if (this.options.mode !== 'auto') return;
    this.isToRoll = true;
    watch(this);
  }

  /**
   * Its turn in the queue has come.
   * @param {boolean} isQuick with true it does without motion
   * @returns {boolean} true when dice started to move
   */
  rollItself(isQuick) {
    if (!this.isWaiting()) return false;
    if (!this.isSeen()) {
      park(this);
      return false;
    }
    const now = optionsOf(this.given);
    const isStill = isQuick || isWithoutMotion(now) || !mayMove(longestThrow(now));
    this.stopWaiting();
    this.throwUnits(this.units, 'auto', isStill);
    return !isStill;
  }

  /**
   * Out of the page: a roll under way is called off. Numbers stay, and a roll that waits for its turn still
   * may.
   */
  leavePage() {
    unqueue(this);
    if (this.isMoving()) this.callOff();
  }

  /** The text comes back: this roll is over for good. */
  end() {
    this.isGone = true;
    this.stopWaiting();
    this.cancel();
    this.element.removeEventListener('click', this.onClick);
  }
}

// Where dice for the text land: beside the line, not on it.
function goalBeside(units, count, radius, width, height) {
  const first = units[0].button.getBoundingClientRect();
  const last = units[units.length - 1].button.getBoundingClientRect();
  const x = (first.left + last.right) / 2;
  const depth = radius * (1.6 + 0.35 * Math.sqrt(count));
  const y = first.top > depth + radius ? first.top - depth : last.bottom + depth;
  return {
    x: clamp(x, radius * 2, width - radius * 2),
    y: clamp(y, radius * 1.6, height - radius * 1.6)
  };
}
