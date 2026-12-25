const MAX_RECORDING_MS = 28_000;
let recorder = null;

// Only empty fields are filled, so nothing the guest typed is lost.
function fill(form, found) {
  let filled = 0;
  for (const [name, value] of Object.entries(found)) {
    const field = form.elements[name];
    if (field && !field.value.trim()) { field.value = value; filled += 1; }
  }
  return filled ? `Filled ${filled} ${filled === 1 ? 'field' : 'fields'}. Check every one before you start.` : 'Nothing new was found.';
}

async function read(blob, form, status) {
  status.textContent = 'Reading…';
  try {
    const response = await fetch('/api/details', { method: 'POST', headers: { 'content-type': blob.type }, body: blob });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    status.textContent = fill(form, result);
  } catch (error) {
    status.textContent = `Could not read that. ${error.message}`;
  }
}

export async function fillFromFile(input, form, status) {
  const [file] = input.files;
  if (file) await read(file, form, status);
  input.value = '';
}

export async function recordDetails(button, form, status) {
  if (recorder) return recorder.stop();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    status.textContent = 'Allow the microphone to do this.';
    return undefined;
  }
  const chunks = [];
  recorder = new MediaRecorder(stream);
  const timer = setTimeout(() => recorder?.stop(), MAX_RECORDING_MS);
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  recorder.onstop = () => {
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
    const { mimeType } = recorder;
    recorder = null;
    button.textContent = 'Tell it by voice';
    read(new Blob(chunks, { type: mimeType }), form, status);
  };
  recorder.start();
  button.textContent = 'Stop and fill';
  status.textContent = 'Say your name, work, income, home and family. You have 28 seconds.';
  return undefined;
}
