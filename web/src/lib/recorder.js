import { openMicrophone } from './api.js';

const SILENCE_MS = 1400;
const NOTHING_SAID_MS = 9000;
const SPEECH_LEVEL = 0.02;

// Records until the speaker pauses, stops by hand, or rambles past `rambleMs`.
export async function record({ rambleMs, onRamble }) {
  const stream = await openMicrophone({ echoCancellation: true, noiseSuppression: true });
  const recorder = new MediaRecorder(stream);
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const chunks = [];
  const started = performance.now();
  let speechStarted = null;
  let lastSpeech = started;
  let interrupted = false;

  const stop = () => recorder.state === 'recording' && recorder.stop();
  const watch = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
    const now = performance.now();
    if (level > SPEECH_LEVEL) {
      speechStarted ??= now;
      lastSpeech = now;
    }
    if (speechStarted && now - speechStarted > rambleMs) {
      interrupted = true;
      stop();
      onRamble();
    } else if (now - lastSpeech > (speechStarted ? SILENCE_MS : NOTHING_SAID_MS)) stop();
  }, 60);

  recorder.ondataavailable = (event) => chunks.push(event.data);
  const done = new Promise((resolve) => {
    recorder.onstop = () => {
      clearInterval(watch);
      stream.getTracks().forEach((track) => track.stop());
      context.close();
      resolve({ clip: new Blob(chunks, { type: recorder.mimeType }), interrupted, spoke: Boolean(speechStarted) });
    };
  });
  recorder.start();
  return { stop, done };
}
