import { openMicrophone } from './api.js';

// One recording at a time. `toggle` starts it, or stops the one that is running. `onDone` gets the finished clip.
export function createRecorder() {
  let recorder = null;
  let opening = false;
  let dropped = false;

  const stop = () => { if (recorder?.state === 'recording') recorder.stop(); };
  async function toggle({ limitMs, onStart, onStop = () => {}, onDone, onFail, onTick = () => {} }) {
    if (recorder) return stop();
    if (opening) return undefined;
    opening = true;
    dropped = false;
    let stream;
    try {
      stream = await openMicrophone();
    } catch (error) {
      return onFail(error);
    } finally {
      opening = false;
    }
    if (dropped) return stream.getTracks().forEach((track) => track.stop());
    const chunks = [];
    const started = performance.now();
    recorder = new MediaRecorder(stream);
    const timer = setInterval(() => {
      const used = (performance.now() - started) / limitMs;
      onTick(Math.min(1, used));
      if (used >= 1) stop();
    }, 100);
    recorder.ondataavailable = ({ data }) => chunks.push(data);
    recorder.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((track) => track.stop());
      const { mimeType } = recorder;
      recorder = null;
      if (dropped) return;
      onStop();
      const clip = new Blob(chunks, { type: mimeType });
      if (clip.size) onDone(clip); else onFail(new Error('Nothing was recorded. Try again.'));
    };
    recorder.start();
    return onStart();
  }
  // Leaving the screen throws the recording away.
  return { toggle, drop() { dropped = true; stop(); } };
}
