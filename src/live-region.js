// The hidden live region that screen readers listen to, and the messages that wait for it.
//
// Messages wait in one list and one timer delivers them, so none can push another out. Results that are ready
// together are read in one go. Automatic ones wait until the automatic dice are still. They are told only if
// they are on screen at that moment, and a crowd of them only as a count.

import { isAutoBusy } from './auto-queue.js';
import { doc, setStyles } from './browser.js';

const HIDDEN = {
  'position': 'absolute',
  'width': '1px',
  'height': '1px',
  'overflow': 'hidden',
  'clip-path': 'inset(50%)',
  'white-space': 'nowrap'
};

// What a press on a small die does, for its description.
const HINTS = { one: 'Press to roll again', all: 'Press to roll them all again' };

// All times are in milliseconds.
const NEW_REGION = 400; // before a screen reader watches a new region
const BETWEEN = 1000; // from one message to the next
const DELAY = 60; // so that messages of the same moment go together
const AUTO_DELAY = 500;
const AUTO_LIMIT = 8000; // an automatic message waits no longer than this
const MAX_SINGLE_AUTO = 3; // more automatic results than this are only counted

let live = null;
let messages = [];
let timer = 0;
let freeAt = 0; // when the region may change again

/**
 * The live region. Made at first use.
 * @returns {{box: HTMLElement, region: HTMLElement, hints: {one: string, all: string}}} hints are the ids of
 *   the descriptions for the small dice
 */
export function liveRegion() {
  if (live && live.box.isConnected) return live;
  const box = doc.createElement('div');
  const region = doc.createElement('div');
  const hints = {};
  const ending = Math.random().toString(36).slice(2, 8);
  setStyles(box, HIDDEN);
  box.className = 'kdice-live';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  box.appendChild(region);
  for (const key of Object.keys(HINTS)) {
    const hint = doc.createElement('span');
    hints[key] = 'kdice-' + key + '-' + ending;
    hint.id = hints[key];
    hint.hidden = true;
    hint.textContent = HINTS[key];
    box.appendChild(hint);
  }
  doc.body.appendChild(box);
  freeAt = Date.now() + NEW_REGION;
  live = { box, region, hints };
  return live;
}

/**
 * Puts a message in the list.
 * @param {string} text
 * @param {object} from
 * @param {{state: string}} from.record the roll itself. Once it is cancelled its message is dropped.
 * @param {Element} [from.key] the element of a roll in the text
 * @param {function(): boolean} [from.isSeen] whether that is on screen
 * @param {boolean} [from.isStep] set for one die of several
 * @param {boolean} [isAuto] for a roll nobody asked for
 */
export function say(text, { record, key, isSeen, isStep }, isAuto) {
  liveRegion();
  // The next step or the total says it all, so steps that nobody has heard yet go. Totals never do.
  if (key) messages = messages.filter(message => !message.isStep || message.key !== key);
  const now = Date.now();
  messages.push({
    text,
    key,
    record,
    isStep: !!isStep,
    isSeen: isAuto && isSeen,
    due: now + (isAuto ? AUTO_DELAY : DELAY),
    late: now + AUTO_LIMIT
  });
  scheduleDelivery();
}

/**
 * Takes back all messages of a roll in the text.
 * @param {Element} key its element
 */
export function unsay(key) {
  messages = messages.filter(message => message.key !== key);
}

// Sets the timer for the next delivery, if there is anything to say.
function scheduleDelivery() {
  if (timer || !messages.length) return;
  const now = Date.now();
  const firstDue = Math.min(...messages.map(message => message.due));
  const onlyAuto = messages.every(message => message.isSeen);
  timer = setTimeout(
    prepareDelivery,
    Math.max(20, freeAt - now, firstDue - now, onlyAuto && isAutoBusy() ? 150 : 0)
  );
}

// Empties the region first, so that the same words twice are still news.
function prepareDelivery() {
  timer = 0;
  const now = Date.now();
  // Automatic messages go together, when their dice are still.
  const isAutoReady = messages.some(
    ({ isSeen, late, due }) => isSeen && (late <= now || (due <= now && !isAutoBusy()))
  );
  const isReady = message => (message.isSeen ? isAutoReady : message.due <= now + 30);
  if (!live || !messages.some(isReady)) {
    scheduleDelivery();
    return;
  }
  live.region.textContent = '';
  timer = setTimeout(() => deliver(isReady), 40);
}

// Writes all messages that are ready into the region.
function deliver(isReady) {
  timer = 0;
  const ready = messages.filter(isReady);
  messages = messages.filter(message => !ready.includes(message));
  const valid = ready.filter(message => message.record.state !== 'cancelled');
  const auto = valid.filter(message => message.isSeen && message.isSeen());
  const told = valid.filter(message => !message.isSeen).map(message => message.text);
  if (auto.length > MAX_SINGLE_AUTO) told.push(auto.length + ' dice rolls landed in the text');
  else told.push(...auto.map(message => message.text));
  if (told.length && live) {
    live.region.textContent = told.join('. ') + '.';
    freeAt = Date.now() + BETWEEN;
  }
  scheduleDelivery();
}

/**
 * Removes the region and forgets every message.
 */
export function removeLiveRegion() {
  clearTimeout(timer);
  if (live) live.box.remove();
  live = null;
  messages = [];
  timer = 0;
}
