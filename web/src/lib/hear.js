import { createPlayer } from './player.js';

// Plays one line in a language. A new line stops the one before it.
export function createHear(onError) {
  let player = null;
  let playing = 0;
  const stop = () => { playing += 1; player?.stop(); };
  async function hear(line, language, from = language, speaksAs) {
    stop();
    const turn = playing;
    player ??= createPlayer();
    player.unlock();
    try {
      const response = await fetch('/api/earpiece/say', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ line, language, from, speaksAs }), signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error);
      const bytes = new Uint8Array(await response.arrayBuffer());
      // The first line is JSON; the voice follows it.
      if (turn === playing) { const voice = player.start(); voice.push(bytes.slice(bytes.indexOf(10) + 1)); voice.end(); }
    } catch (error) {
      if (turn === playing) onError(error);
    }
  }
  return { hear, stop };
}
