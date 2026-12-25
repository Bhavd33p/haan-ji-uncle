// Finds where someone starts and stops talking. Counts samples rather than clock time, so it behaves the same in tests.
const EARLY_MS = 450;
const PAUSE_MS = 900;
const MIN_SPEECH_MS = 350;
const MIN_NUMBER_MS = 120; // "Two" is shorter than any question.
const MAX_CLIP_MS = 25_000;
const LEAD_IN_MS = 300;
const MIN_LEVEL = 0.008;

export function createSegmenter({ sampleRate, onStart = () => {}, onEarly, onResume, onEnd, onLevel = () => {} }) {
  const inMs = (samples) => (samples / sampleRate) * 1000;
  let noise = MIN_LEVEL;
  let blocks = [];
  let length = 0;
  let speechStart = null;
  let speechEnd = 0;
  let early = false;
  let shortest = MIN_SPEECH_MS;

  const clear = () => { blocks = []; length = 0; speechStart = null; early = false; };

  function clip() {
    const samples = new Float32Array(length);
    let at = 0;
    for (const block of blocks) { samples.set(block, at); at += block.length; }
    return samples;
  }

  function push(block) {
    const level = Math.sqrt(block.reduce((sum, value) => sum + value * value, 0) / block.length);
    const speaking = level > Math.max(MIN_LEVEL, noise * 2.5);
    // Follows the room: drops quickly to a quieter level, rises slowly so speech is not learnt as noise.
    const share = inMs(block.length) / 60;
    noise += (level - noise) * Math.min(1, (level < noise ? 0.2 : 0.004) * share);
    onLevel(level);
    blocks.push(block);
    length += block.length;
    if (speaking) {
      if (early) { early = false; onResume(); }
      if (speechStart === null) { speechStart = length - block.length; onStart(); }
      speechEnd = length;
    }
    if (speechStart === null) {
      while (blocks.length > 1 && inMs(length - blocks[0].length) > LEAD_IN_MS) length -= blocks.shift().length;
      return;
    }
    const quiet = inMs(length - speechEnd);
    const full = inMs(length) >= MAX_CLIP_MS;
    const enough = inMs(speechEnd - speechStart) > shortest;
    if (enough && !early && (quiet >= EARLY_MS || full)) { early = true; onEarly(clip()); }
    if (quiet >= PAUSE_MS || full) {
      const complete = early;
      clear();
      if (complete) onEnd();
    }
  }

  return { push, expectNumber(value) { shortest = value ? MIN_NUMBER_MS : MIN_SPEECH_MS; }, clear() { if (early) onResume(); clear(); } };
}
