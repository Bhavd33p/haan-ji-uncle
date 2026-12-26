import { createSegmenter } from './segmenter.js';
import { openMicrophone } from './api.js';
import { toWav } from './wav.js';

const START_MS = 5000;

// Listens all the time. onEarly gets a clip at the first short pause, so work can start before it is certain that
// they have finished. Then either onResume (they carried on, drop it) or onEnd (they had finished) follows.
export async function createListener({ deviceId, onStart, onEarly, onResume, onEnd, onLevel, onLost }) {
  // The other person is across the table, so nothing may filter out distant voices.
  const stream = await openMicrophone({
    deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: true,
  });
  const [track] = stream.getAudioTracks();
  track.onended = () => onLost();
  const context = new AudioContext();
  const release = () => { track.onended = null; stream.getTracks().forEach((each) => each.stop()); context.close(); };
  try {
    // A browser may hold sound back until the next tap, and then resume() never settles.
    const late = new Promise((_, reject) => { setTimeout(() => reject(new Error('The microphone did not start. Tap Start listening.')), START_MS); });
    await Promise.race([context.resume(), late]);
    await context.audioWorklet.addModule('/capture-worklet.js');
  } catch (error) {
    release();
    throw error;
  }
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
    alive: () => track.readyState === 'live' && context.state === 'running',
    expectNumber: segmenter.expectNumber,
    mute(value) {
      muted = value;
      if (value) segmenter.clear();
    },
    stop() {
      capture.port.onmessage = null;
      segmenter.clear();
      release();
    },
  };
}
