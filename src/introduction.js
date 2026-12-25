// The guest introduces themselves once, and gets it back in another language in their own voice.
import { HttpError } from './http.js';
import { LANGUAGES } from '../public/languages.js';

// Content Studio uses its own code for Odia and has not been tried with it here.
const isLanguage = (code) => Object.hasOwn(LANGUAGES, code) && !LANGUAGES[code].voice && code !== 'od-IN';
const MAX_SECONDS = 30;
const JOB = /^[\w-]{8,64}$/;

function secondsOf(wav) {
  if (wav.length < 45 || wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') throw new HttpError(415, 'Send a WAV recording');
  const bytesPerSecond = wav.readUInt32LE(28);
  if (!bytesPerSecond) throw new HttpError(415, 'Send a WAV recording');
  return (wav.length - 44) / bytesPerSecond;
}

export const createIntroduction = ({ sarvam }) => ({
  // Dubbing is charged by the second, so the length is checked before anything is sent.
  async start(wav, { from, to }) {
    if (!isLanguage(from) || !isLanguage(to) || from === to) throw new HttpError(400, 'Choose two different languages');
    const seconds = secondsOf(wav);
    if (seconds < 3) throw new HttpError(400, 'That was too short. Talk for at least 3 seconds.');
    if (seconds > MAX_SECONDS) throw new HttpError(413, `Keep it under ${MAX_SECONDS} seconds`);
    return { job: await sarvam.dub(wav, from, to) };
  },
  async check(job) {
    if (!JOB.test(job)) throw new HttpError(404, 'Not found');
    return sarvam.dubbed(job);
  },
});
