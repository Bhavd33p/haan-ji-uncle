// Plays 16-bit samples as they arrive and keeps them, so the line can be said again.
export function createPlayer(rate = 24_000) {
  const context = new AudioContext();
  let sources = new Set();
  let line = null;

  function begin(onDone) {
    stop();
    const current = { chunks: [], odd: new Uint8Array(0), next: 0, ended: false, onDone };
    line = current;
    return current;
  }

  function settle(current) {
    if (line === current && current.ended && sources.size === 0) { const done = current.onDone; current.onDone = null; done?.(); }
  }

  function schedule(current, { samples, pitch }) {
    const buffer = context.createBuffer(1, samples.length, pitch);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    sources.add(source);
    source.onended = () => { sources.delete(source); settle(current); };
    current.next = Math.max(current.next, context.currentTime + 0.03);
    source.start(current.next);
    current.next += buffer.duration;
  }

  function stop() {
    const playing = sources;
    sources = new Set();
    for (const source of playing) { source.onended = null; source.stop(); }
  }

  return {
    // Browsers allow sound only after a tap, so call this inside one.
    unlock: () => context.resume(),
    // Seconds of sound still to play.
    left: () => Math.max(0, (line?.next ?? 0) - context.currentTime),
    stop,
    start(onDone) {
      const current = begin(onDone);
      return {
        // `pitch` is the sample rate of this part, which a live call may change as it goes.
        push(bytes, pitch = rate) {
          if (line !== current) return;
          const all = new Uint8Array(current.odd.length + bytes.length);
          all.set(current.odd); all.set(bytes, current.odd.length);
          const even = all.length - (all.length % 2);
          current.odd = all.slice(even);
          if (even === 0) return;
          const view = new DataView(all.buffer, 0, even);
          const samples = Float32Array.from({ length: even / 2 }, (_, i) => view.getInt16(i * 2, true) / 0x8000);
          const part = { samples, pitch };
          current.chunks.push(part);
          schedule(current, part);
        },
        end() { current.ended = true; settle(current); },
      };
    },
    again(onDone) {
      if (!line?.chunks.length) return false;
      const { chunks, ended } = line;
      if (!ended) return false;
      const current = begin(onDone);
      current.chunks = chunks;
      current.ended = true;
      chunks.forEach((part) => schedule(current, part));
      return true;
    },
  };
}
