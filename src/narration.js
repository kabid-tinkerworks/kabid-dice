// Reads rolls aloud with the recorded voice, one after another, and sends captions.

import { doc, root } from './browser.js';
import { PAUSES } from './data/spoken-words.js';
import { isRushing } from './animation.js';
import { lettersOf, nameClips, numberClips, resultClips, withEndings } from './narration-words.js';
import { sendEvent } from './page-code.js';
import { settings } from './settings.js';
import { audioContext, maySound, wakeAudio } from './sound.js';
import { changeSpeed, decodeVoice, hasVoice, joinClips } from './voice-recording.js';

let turn = 0; // goes up with every hush(), so that whatever was asked for before is not said any more
let speaking = []; // the sounds under way
let voiceFreeAt = 0; // on the clock of the audio context
let captionTimers = [];
let captionsFreeAt = 0; // in seconds, for captions without the voice
let hasCaption = false; // whether the page may still show one
let lastClips = [];

/**
 * Can these options be heard now?
 * @param {object} options
 * @returns {boolean}
 */
export const isHeard = ({ narrate }) =>
  narrate !== 'off' && hasVoice() && !!doc && !doc.hidden && maySound() && !!audioContext();

/**
 * Is there anything to say now, aloud or in captions?
 * @param {object} options
 * @returns {boolean}
 */
export const isTold = options => isHeard(options) || (options.captions && !!doc && !doc.hidden);

/**
 * Is the voice speaking?
 * @returns {boolean}
 */
export const isSpeaking = () => speaking.length > 0;

/**
 * Is the voice speaking, or a caption on its way?
 * @returns {boolean}
 */
export const isTelling = () => captionTimers.length > 0 || isSpeaking();

// The words of a caption with their times in seconds. A clip of several words shares its time by their
// length. `places` has the start and the length of each clip, and `scale` makes seconds of them.
function captionWords(clips, places, scale) {
  const words = [];
  let isNewSentence = true;
  let isJoined = false; // to the word before, as in “thirty-eight”
  clips.forEach((clip, i) => {
    if (clip === ',' || clip === '.') {
      if (words.length) words[words.length - 1].text += clip;
      if (clip === '.') isNewSentence = true;
      return;
    }
    const letters = lettersOf(clip);
    const size = letters.length || 1;
    const [at, length] = places[i] || [0, 0];
    let done = 0;
    for (const word of letters.split(' ')) {
      const text = isNewSentence ? word.charAt(0).toUpperCase() + word.slice(1) : word;
      const start = (at + (length * done) / size) * scale;
      done += word.length + 1;
      const end = (at + (length * Math.min(size, done)) / size) * scale;
      if (isJoined) {
        const last = words[words.length - 1];
        last.text += text;
        last.end = end;
      } else words.push({ text, start, end });
      isJoined = false;
      isNewSentence = false;
    }
    isJoined = clip.startsWith('t:');
  });
  if (words.length) words[words.length - 1].text += '.';
  return words;
}

// Sends the event for captions at the moment the words begin. `wait` is in seconds.
function sendCaption(words, duration, wait) {
  const timer = setTimeout(
    () => {
      captionTimers = captionTimers.filter(other => other !== timer);
      const detail = { text: words.map(word => word.text).join(' '), words, duration };
      sendEvent(doc, new root.CustomEvent('kabiddice:say', { detail }));
    },
    Math.max(0, wait * 1000)
  );
  captionTimers.push(timer);
  hasCaption = true;
}

// Captions without the voice go at the pace of somebody who reads aloud.
function showSilently(clips, { narrateSpeed }) {
  const now = Date.now() / 1000;
  const places = [];
  let at = 0;
  clips.forEach((clip, i) => {
    const length = PAUSES[clip] || 0.12 + lettersOf(clip).length * 0.055;
    if (!PAUSES[clip]) places[i] = [at, length];
    at += length;
  });
  const start = Math.max(now, captionsFreeAt);
  captionsFreeAt = start + at / narrateSpeed + 0.35;
  sendCaption(captionWords(clips, places, 1 / narrateSpeed), at / narrateSpeed, start - now);
}

// Plays a sound when the one before it is over, and sends its caption.
function play(clips, voice, { narrateSpeed, narrateVolume }) {
  const context = audioContext();
  const joined = joinClips(clips, voice);
  const samples = changeSpeed(joined.samples, voice.rate, narrateSpeed);
  const buffer = context.createBuffer(1, samples.length, voice.rate);
  const source = context.createBufferSource();
  const volume = context.createGain();
  buffer.getChannelData(0).set(samples);
  source.buffer = buffer;
  volume.gain.value = narrateVolume;
  source.connect(volume).connect(context.destination);
  const start = Math.max(context.currentTime + 0.03, voiceFreeAt);
  source.start(start);
  const words = captionWords(clips, joined.places, samples.length / joined.samples.length / voice.rate);
  sendCaption(words, buffer.duration, start - context.currentTime);
  voiceFreeAt = start + buffer.duration + 0.25 / narrateSpeed;
  speaking.push(source);
  source.onended = () => {
    speaking = speaking.filter(other => other !== source);
  };
}

// Escape stops the voice.
function onKey(event) {
  if (event.key === 'Escape') hush();
}

/**
 * Forgets the Escape key, the last roll and whatever is being said.
 */
export function endNarration() {
  hush();
  lastClips = [];
  doc.removeEventListener('keydown', onKey);
}

// Says clips aloud. `record` is the roll they belong to.
function speak(clips, options, record) {
  const own = turn;
  const context = audioContext();
  doc.addEventListener('keydown', onKey); // the same listener is only ever added once
  wakeAudio(context);
  decodeVoice(context)
    .then(voice => {
      const isOutdated = own !== turn || (record && record.state === 'cancelled');
      if (!isOutdated) play(clips, voice, options);
    })
    .catch(() => {});
}

// Says clips aloud or shows them, as the options want it.
function tell(clips, options, record) {
  if (isHeard(options)) speak(clips, options, record);
  else if (options.captions) showSilently(clips, options);
}

/**
 * Stops the voice and takes captions away.
 */
export function hush() {
  turn += 1;
  voiceFreeAt = 0;
  captionsFreeAt = 0;
  const isCutShort = isTelling();
  captionTimers.splice(0).forEach(clearTimeout);
  if (doc && (isCutShort || hasCaption)) sendEvent(doc, new root.CustomEvent('kabiddice:hush'));
  hasCaption = false;
  for (const source of speaking.splice(0)) {
    try {
      source.stop();
    } catch (error) {
      // It had ended.
    }
  }
}

/**
 * Names a roll while its dice are in the air.
 * @param {object} roll
 * @param {object} options
 * @param {object} record
 */
export function narrateName(roll, options, record) {
  hush();
  if (options.narrate !== 'total') tell(withEndings(nameClips(roll)), options, record);
}

/**
 * Tells what came of a roll.
 * @param {object} roll
 * @param {object} result
 * @param {object} options
 * @param {object} record
 * @param {boolean} withName set when the roll was not named while it was in the air
 */
export function narrateResult(roll, result, options, record, withName) {
  const told = withEndings(resultClips(roll, result, options.narrate));
  const all = options.narrate === 'total' ? told : withEndings(nameClips(roll)).concat('.', told);
  if (isRushing()) hush();
  tell(withName ? all : told, options, record);
  lastClips = all;
}

/**
 * Tells the number of a single die.
 * @param {number} number
 * @param {object} options
 * @param {object} record
 */
export function narrateNumber(number, options, record) {
  hush();
  tell(withEndings(numberClips(number)), options, record);
}

/**
 * Says the last roll again.
 * @returns {boolean} false when there is nothing to say or no way to say it
 */
export function sayAgain() {
  const isSilent = settings.narrate === 'off' && hasVoice() && !settings.captions;
  const options = isSilent ? Object.assign({}, settings, { narrate: 'roll' }) : settings;
  if (!lastClips.length || !isTold(options)) return false;
  hush();
  tell(lastClips, options);
  return true;
}
