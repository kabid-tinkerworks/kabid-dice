// Code of the page, such as its callbacks and listeners, runs only through here.
//
// A throw without motion that such code starts is finished a moment later. So a page that rolls again in
// every callback keeps rolling and does not hang.

let depth = 0; // how many calls into the page are under way
let postponed = [];

/**
 * Throws an error where it can be seen, without stopping what is going on.
 * @param {Error} error
 */
export function report(error) {
  setTimeout(() => {
    throw error;
  });
}

// Runs code of the page. An error in it is reported and never stops the dice.
function runPageCode(work) {
  depth += 1;
  try {
    work();
  } catch (error) {
    report(error);
  } finally {
    depth -= 1;
  }
}

/**
 * Calls a function of the page, if there is one.
 * @param {Function|null} callback
 * @param {...*} values
 */
export function callPage(callback, ...values) {
  if (callback) runPageCode(() => callback(...values));
}

/**
 * Sends an event to the page.
 * @param {EventTarget} target
 * @param {Event} event
 */
export const sendEvent = (target, event) => runPageCode(() => target.dispatchEvent(event));

/**
 * Is code of the page running now?
 * @returns {boolean}
 */
export const isInPageCode = () => depth > 0;

/**
 * Runs something soon, so that a promise is returned before its dice land.
 * @param {object} owner the roll it belongs to
 * @param {boolean} isAuto whether nobody asked for that roll
 * @param {function()} work
 */
export function postpone(owner, isAuto, work) {
  const item = { owner, isAuto, work, timer: 0 };
  item.timer = setTimeout(() => {
    postponed = postponed.filter(other => other !== item);
    work();
  });
  postponed.push(item);
}

// Takes some of the postponed work off the list.
function takePostponed(isWanted) {
  const taken = postponed.filter(isWanted);
  postponed = postponed.filter(item => !taken.includes(item));
  for (const { timer } of taken) clearTimeout(timer);
  return taken;
}

/**
 * Runs now what was postponed.
 * @param {function({owner: object, isAuto: boolean}): boolean} isWanted
 */
export function runPostponed(isWanted) {
  for (const { work } of takePostponed(isWanted)) work();
}

/**
 * Forgets what was postponed for a roll.
 * @param {object} owner
 */
export function dropPostponed(owner) {
  takePostponed(item => item.owner === owner);
}
