import { openMicrophone } from './ui.js';

let recorder = null;
let opening = false;

// Starts a recording, or stops the one that is running. `onDone` gets the finished clip.
export async function toggleRecording(button, { limitMs, recordingLabel, onStart, onDone, onFail, onTick = () => {} }) {
  if (recorder) return recorder.stop();
  if (opening) return undefined;
  opening = true;
  let stream;
  try {
    stream = await openMicrophone();
  } catch (error) {
    return onFail(error);
  } finally {
    opening = false;
  }
  const idleLabel = button.textContent;
  const chunks = [];
  const started = performance.now();
  recorder = new MediaRecorder(stream);
  const stop = () => { if (recorder?.state === 'recording') recorder.stop(); };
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
    button.textContent = idleLabel;
    button.classList.remove('on');
    const clip = new Blob(chunks, { type: mimeType });
    if (clip.size) onDone(clip); else onFail(new Error('Nothing was recorded. Try again.'));
  };
  recorder.start();
  button.textContent = recordingLabel;
  button.classList.add('on');
  return onStart();
}
