// Which text of the page was turned into dice, and what it was before.
//
// Text the page has taken out may be gone for good or may come back, as in a tab or a long list. Its records
// are held only as long as the page itself holds the text, and are taken up again when they are needed.

import { watch } from './auto-queue.js';
import { holdLoosely } from './browser.js';

// Each record has
//   node, text   the text node and all of the text it had
//   rolls        the rolls that stand in it now
//   pieces       what the text was split into, in order: {node, start, text, roll}, where roll is only set
//                for dice
//   ends         where the ends of the selection were, if they were in this text
let records = [];
let awayRecords = [];

const isOnPage = record => record.rolls.some(({ element }) => element.isConnected);

/**
 * Adds a record.
 * @param {object} record
 */
export function addRecord(record) {
  records.push(record);
}

/**
 * Removes a record.
 * @param {object} record
 */
export function removeRecord(record) {
  records = records.filter(other => other !== record);
}

/**
 * All rolls in the text.
 * @returns {object[]}
 */
export const allRolls = () => records.flatMap(({ rolls }) => rolls);

/**
 * Takes up all records again, also those of text that is not on the page now.
 */
export function gatherRecords() {
  const found = awayRecords.map(ref => ref.deref()).filter(record => record && record.rolls.length);
  awayRecords = [];
  for (const record of found) {
    records.push(record);
    if (!isOnPage(record)) continue;
    for (const roll of record.rolls) if (roll.isWaiting()) watch(roll);
  }
}

/**
 * Sorts the records: which text is on the page, and which was taken out for now.
 */
export function settleRecords() {
  gatherRecords();
  records = records.filter(record => {
    if (isOnPage(record)) return true;
    for (const roll of record.rolls) roll.leavePage();
    awayRecords.push(holdLoosely(record));
    return false;
  });
}
