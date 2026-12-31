// The style sheet of the kit, in the document and in every shadow root that has dice.

import { doc, holdLoosely, root } from './browser.js';
import RULES from './style.css';
import { isFunction } from './util.js';

// One sheet for all places, where the browser can share one. It is not blocked by a strict content security
// policy.
let sheet = null;

// The places that have the styles, as {place, tag}. A shadow root the page has let go of is not held here.
let styled = [];

// Makes the shared sheet, or leaves it null.
function makeSheet() {
  if (sheet || !isFunction(root.CSSStyleSheet) || !('adoptedStyleSheets' in doc)) return;
  try {
    sheet = new root.CSSStyleSheet();
    sheet.replaceSync(RULES);
  } catch (error) {
    sheet = null;
  }
}

/**
 * Gives a document or a shadow root the style sheet, once.
 * @param {Document|ShadowRoot} place
 */
export function addStyles(place) {
  styled = styled.filter(entry => entry.place.deref());
  const isKnown = styled.some(entry => entry.place.deref() === place);
  // A page may have replaced its list of style sheets since.
  if (isKnown && (!sheet || place.adoptedStyleSheets.includes(sheet))) return;
  makeSheet();
  let tag = null;
  if (sheet) place.adoptedStyleSheets = Array.from(place.adoptedStyleSheets).concat(sheet);
  else {
    tag = doc.createElement('style');
    tag.textContent = RULES;
    (place.head || place).appendChild(tag);
  }
  if (!isKnown) styled.push({ place: holdLoosely(place), tag: tag && holdLoosely(tag) });
}

/**
 * The documents and shadow roots that have the styles.
 * @returns {(Document|ShadowRoot)[]}
 */
export const styledPlaces = () => styled.map(entry => entry.place.deref()).filter(Boolean);

/**
 * Takes the style sheet back from everywhere.
 */
export function removeStyles() {
  for (const { place: placeRef, tag: tagRef } of styled) {
    const place = placeRef.deref();
    const tag = tagRef && tagRef.deref();
    if (place && sheet) {
      place.adoptedStyleSheets = Array.from(place.adoptedStyleSheets).filter(other => other !== sheet);
    }
    if (tag) tag.remove();
  }
  styled = [];
}
