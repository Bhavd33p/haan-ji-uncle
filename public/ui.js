export const $ = (id) => document.getElementById(id);
export const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const PROBLEMS = {
  NotAllowedError: 'The microphone is blocked. Allow it in your browser’s site settings, then try again.',
  NotFoundError: 'No microphone was found. Connect one, or type instead.',
  NotReadableError: 'Another app is using the microphone. Close it, then try again.',
  OverconstrainedError: 'That microphone is no longer connected. Pick another one.',
  TimeoutError: 'That took too long. Check your connection and try again.',
};

export function explain(error) {
  if (PROBLEMS[error.name]) return PROBLEMS[error.name];
  if (error instanceof TypeError) return navigator.onLine ? 'The app could not be reached. Try again.' : 'You are offline. Connect to the internet and try again.';
  return error.message || 'Something went wrong. Try again.';
}

export async function openMicrophone(audio = true) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('The microphone works only on a secure (https) link, in a recent browser.');
  return navigator.mediaDevices.getUserMedia({ audio });
}

export async function api(path, { timeoutMs = 30_000, json, ...options } = {}) {
  const response = await fetch(path, {
    signal: AbortSignal.timeout(timeoutMs),
    ...(json && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(json) }),
    ...options,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? 'The app could not be reached. Try again.');
  return result;
}
