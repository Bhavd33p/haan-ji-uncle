import { api } from './api.js';

const MAX_FILE_BYTES = 8_000_000;

// Reads a biodata or a recording. Only empty fields are filled, so nothing the guest typed is lost.
export async function readDetails(blob, facts) {
  if (blob.size > MAX_FILE_BYTES) throw new Error('That file is over 8 MB. Use a smaller one.');
  const found = await api('/api/details', { method: 'POST', headers: { 'content-type': blob.type }, body: blob, timeoutMs: 80_000 });
  const fresh = Object.entries(found).filter(([name, value]) => name in facts && value && !facts[name].trim());
  return {
    fresh: Object.fromEntries(fresh),
    message: fresh.length ? `Filled ${fresh.length} ${fresh.length === 1 ? 'field' : 'fields'}. Check every one before you start.` : 'Nothing new was found.',
  };
}
