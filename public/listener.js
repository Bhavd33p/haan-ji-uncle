import { createSegmenter } from './segmenter.js';
import { toWav } from './wav.js';

// Listens all the time. onEarly gets a clip at the first short pause, so work can start before it is certain that
// they have finished. Then either onResume (they carried on, drop it) or onEnd (they had finished) follows.
export async function createListener({ deviceId, onStart, onEarly, onResume, onEnd, onLevel }) {
  // The other person is across the table, so nothing may filter out distant voices.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  });
  const context = new AudioContext();
  await context.resume();
  await context.audioWorklet.addModule('capture-worklet.js');
  const segmenter = createSegmenter({
    sampleRate: context.sampleRate,
    onEarly: (samples) => onEarly(toWav(samples, context.sampleRate)),
    onStart, onResume, onEnd, onLevel,
  });
  const capture = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 });
  let muted = false;
  capture.port.onmessage = ({ data }) => { if (!muted) segmenter.push(data); };
  context.createMediaStreamSource(stream).connect(capture);

  return {
    mute(value) {
      muted = value;
      if (value) segmenter.clear();
    },
    stop() {
      capture.port.onmessage = null;
      segmenter.clear();
      stream.getTracks().forEach((track) => track.stop());
      context.close();
    },
  };
}
