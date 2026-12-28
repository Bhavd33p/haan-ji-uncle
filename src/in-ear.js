// What plays in the guest's earphones: first what the answer means in their own language, then the words to say, slowly
// enough to repeat.
import { isLanguage } from '../shared/languages.js';
import { SAMPLE_RATE } from './sarvam.js';

// The guest already knows their own language, so that part is slowed down less.
const PACES = { normal: { own: 1, theirs: 1 }, slow: { own: 0.9, theirs: 0.75 }, slower: { own: 0.8, theirs: 0.6 } };
const PAUSE_SECONDS = 0.5;
const PAUSE = new Uint8Array(SAMPLE_RATE * PAUSE_SECONDS * 2);

export const paceOf = (speed) => PACES[Object.hasOwn(PACES, speed ?? '') ? speed : 'slow'];

// Plays streams of 16-bit samples one after another with a pause between them.
export function join(streams) {
  const readers = streams.map((stream) => stream.getReader());
  let at = 0;
  let sent = 0;
  return new ReadableStream({
    async pull(controller) {
      const { done, value } = await readers[at].read();
      if (!done) {
        sent += value.length;
        return controller.enqueue(value);
      }
      at += 1;
      if (at === readers.length) return controller.close();
      // Half a sample left over would turn everything after it into noise.
      const pause = sent % 2 ? new Uint8Array(PAUSE.length + 1) : PAUSE.slice();
      sent += pause.length;
      return controller.enqueue(pause);
    },
    cancel: (reason) => Promise.allSettled(readers.map((reader) => reader.cancel(reason))),
  });
}

export function createInEar({ sarvam, voice, log = console.error }) {
  async function speak(text, language, pace) {
    try {
      return await sarvam.speakStream(text, { speaker: voice, language: isLanguage(language) ? language : 'hi-IN', pace });
    } catch (error) {
      log('whisper speech failed:', error.message);
      return null;
    }
  }

  return {
    // `means` may be a promise. `hears` is "both", "own" (only the meaning) or "theirs" (only the words to say).
    async answer({ line, language, means, own, hears, speed }) {
      const pace = paceOf(speed);
      const meaning = language === own || hears === 'theirs' ? null : Promise.resolve(means).then((text) => text && speak(text, own, pace.own));
      if (meaning && hears === 'own') return await meaning || speak(line, language, pace.theirs);
      const parts = (await Promise.all([meaning, speak(line, language, language === own ? pace.own : pace.theirs)])).filter(Boolean);
      return parts.length > 1 ? join(parts) : parts[0] ?? null;
    },
    explain: (line, own, speed) => speak(line, own, paceOf(speed).own),
  };
}
