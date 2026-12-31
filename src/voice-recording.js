// The recorded voice: one sound with every word in it. Its clips are joined into sentences here.

import { root } from './browser.js';
import { PAUSES } from './data/spoken-words.js';
import { fail } from './errors.js';
import { TAU } from './util.js';

let recording = null; // as addVoice() got it
let clipTimes = null; // the name of each clip with its start and length, in seconds
let decoded = null; // a promise for the sound

/**
 * Takes the recorded voice of kabid-voice.js, which calls this by itself.
 * @param {{first: number, clips: string, data: string}} given clips is "name start length;…" in milliseconds,
 *   data the sound as base64, and first the start of the first word in seconds
 */
export function addVoice(given) {
  if (!given || typeof given.data !== 'string' || typeof given.clips !== 'string') {
    fail('addVoice() takes a voice made for this kit.', given);
  }
  recording = given;
  decoded = null;
  clipTimes = {};
  for (const clip of given.clips.split(';')) {
    const match = /^(.+) (\d+) (\d+)$/.exec(clip);
    if (match) clipTimes[match[1]] = [match[2] / 1000, match[3] / 1000];
  }
}

/**
 * Has the page added a voice?
 * @returns {boolean}
 */
export const hasVoice = () => !!recording;

/**
 * Forgets the decoded sound, but not the recording.
 */
export function forgetDecoded() {
  decoded = null;
}

// Turns base64 into bytes.
function bytesOf(base64) {
  const text = root.atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

/**
 * Decodes the recording, once.
 * @param {AudioContext} context
 * @returns {Promise<{samples: Float32Array, rate: number, shift: number}>}
 */
export function decodeVoice(context) {
  if (decoded) return decoded;
  const { data, first } = recording;
  decoded = context.decodeAudioData(bytesOf(data).buffer).then(buffer => {
    const samples = buffer.getChannelData(0);
    const rate = buffer.sampleRate;
    // Some browsers leave a little silence in front of an MP3 and some do not. The first word tells.
    const late = samples.findIndex(sample => Math.abs(sample) > 0.05) / rate - first;
    return { samples, rate, shift: Math.abs(late) < 0.2 ? late : 0 };
  });
  decoded.catch(() => {
    decoded = null;
  });
  return decoded;
}

/**
 * Joins clips into one sound. They overlap a little and are eased in and out, so that no joint can be heard.
 * @param {string[]} clips
 * @param {{samples: Float32Array, rate: number, shift: number}} voice
 * @returns {{samples: Float32Array, places: number[][]}} places has the start and the length of each clip, in
 *   samples
 */
export function joinClips(clips, { samples, rate, shift }) {
  const overlap = Math.round(0.004 * rate);
  const ease = Math.round(0.005 * rate);
  const pieces = [];
  const places = [];
  let at = 0;
  clips.forEach((clip, i) => {
    if (PAUSES[clip]) {
      at += Math.round(PAUSES[clip] * rate);
      return;
    }
    if (!clipTimes[clip]) return;
    const [start, seconds] = clipTimes[clip];
    const from = Math.max(0, Math.round((start + shift - 0.002) * rate));
    const length = Math.round((seconds + 0.006) * rate);
    pieces.push({ at, from, length });
    places[i] = [at, length];
    at += length - overlap;
  });
  const joined = new Float32Array(at + overlap + ease);
  for (const { at: start, from, length } of pieces) {
    for (let i = 0; i < length; i++) {
      joined[start + i] += (samples[from + i] || 0) * Math.min(1, i / ease, (length - i) / ease);
    }
  }
  return { samples: joined, places };
}

// Where near a place a sound goes on best after the piece before. `half` is where that piece fades out.
function bestStart(samples, place, half, length, reach) {
  let best = place;
  let highest = -Infinity;
  for (let shift = -reach; shift <= reach; shift += 6) {
    if (place + shift < 0) continue;
    let match = 0;
    for (let i = 0; i < length; i += 5) match += samples[half + i] * samples[place + shift + i];
    if (match > highest) {
      highest = match;
      best = place + shift;
    }
  }
  return best;
}

/**
 * Makes speech slower or faster at the same pitch: short pieces, each laid where it fits the one before it
 * best.
 * @param {Float32Array} samples
 * @param {number} rate samples a second
 * @param {number} speed
 * @returns {Float32Array}
 */
export function changeSpeed(samples, rate, speed) {
  if (Math.abs(speed - 1) < 0.01 || !samples.length) return samples;
  const size = Math.round((0.034 * rate) / 2) * 2;
  const step = size / 2;
  const reach = Math.round(0.008 * rate);
  const changed = new Float32Array(Math.ceil(samples.length / speed) + 2 * size);
  let to = 0;
  let from = 0;
  for (let k = 0; ; k++) {
    const place = Math.round(k * step * speed);
    if (place + size + reach >= samples.length) break;
    from = k ? bestStart(samples, place, from + step, step, reach) : place;
    for (let i = 0; i < size; i++) {
      changed[to + i] += samples[from + i] * (0.5 - 0.5 * Math.cos((TAU * (i + 0.5)) / size));
    }
    to += step;
  }
  return changed.subarray(0, to + step);
}
