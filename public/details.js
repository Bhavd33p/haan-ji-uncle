import { toggleRecording } from './record.js';
import { api, explain } from './ui.js';

const MAX_RECORDING_MS = 28_000;
const MAX_FILE_BYTES = 8_000_000;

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
    const found = await api('/api/details', { method: 'POST', headers: { 'content-type': blob.type }, body: blob, timeoutMs: 80_000 });
    status.textContent = fill(form, found);
  } catch (error) {
    status.textContent = `Could not read that. ${explain(error)}`;
  }
}

export async function fillFromFile(input, form, status) {
  const [file] = input.files;
  if (file?.size > MAX_FILE_BYTES) status.textContent = 'That file is over 8 MB. Use a smaller one.';
  else if (file) await read(file, form, status);
  input.value = '';
}

export const recordDetails = (button, form, status, onFilled) => toggleRecording(button, {
  limitMs: MAX_RECORDING_MS,
  recordingLabel: 'Stop and fill',
  onStart: () => { status.textContent = 'Say your name, work, income, home and family. You have 28 seconds.'; },
  onDone: async (clip) => { await read(clip, form, status); onFilled(); },
  onFail: (error) => { status.textContent = explain(error); },
});
