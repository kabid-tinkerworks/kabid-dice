// The one audio context of the kit, and the click of a die.

import { root } from './browser.js';

const CLICK_LENGTH = 0.045; // in seconds
const CLICK_PAUSE = 28; // the least time between two clicks, in milliseconds

let audio = null;
let lastClick = 0;

/**
 * Lets an audio context run again that the browser has put to sleep.
 * @param {AudioContext} context
 */
export function wakeAudio(context) {
  if (context.state !== 'running') context.resume().catch(() => {});
}

/**
 * The audio context, made at first use.
 * @returns {AudioContext|null} null where there is no sound
 */
export function audioContext() {
  if (audio) return audio;
  try {
    audio = new root.AudioContext();
  } catch (error) {
    audio = null;
  }
  return audio;
}

/**
 * Closes the audio context.
 */
export function closeAudio() {
  if (audio) audio.close().catch(() => {});
  audio = null;
}

/**
 * May the page make a sound? A browser allows that once somebody has pressed or typed something on it.
 * @returns {boolean}
 */
export function maySound() {
  const { navigator } = root;
  return !navigator || !navigator.userActivation || navigator.userActivation.hasBeenActive;
}

/**
 * The click of a die, made on the spot. No sound file is needed.
 * @param {number} strength from 0 to 1
 * @param {number} size of the die. A large one sounds lower.
 */
export function playClick(strength, size) {
  const now = Date.now();
  if (!root.AudioContext || now - lastClick < CLICK_PAUSE || !maySound()) return;
  lastClick = now;
  try {
    const context = audioContext();
    if (context.state !== 'running') {
      wakeAudio(context);
      return;
    }
    // Noise that dies away, through a filter that makes it wooden.
    const length = Math.floor(context.sampleRate * CLICK_LENGTH);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 6);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.Q.value = 2.5;
    filter.frequency.value = (2600 + Math.random() * 900) * Math.sqrt(44 / size);
    volume.gain.value = 0.5 * strength;
    source.connect(filter).connect(volume).connect(context.destination);
    source.start();
  } catch (error) {
    audio = null;
  }
}
