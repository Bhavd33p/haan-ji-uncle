// Averages neighbouring samples down to a lower rate and writes them as 16-bit numbers after `offset` bytes.
export function toPcm(samples, sampleRate, rate, offset = 0) {
  const step = sampleRate / rate;
  const count = Math.floor(samples.length / step);
  const view = new DataView(new ArrayBuffer(offset + count * 2));
  for (let i = 0; i < count; i += 1) {
    const from = Math.floor(i * step);
    const to = Math.max(from + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = from; j < to; j += 1) sum += samples[j];
    view.setInt16(offset + i * 2, Math.max(-1, Math.min(1, sum / (to - from))) * 0x7fff, true);
  }
  return view;
}

// Speech recognition needs 16 kHz, so sending more only slows the upload.
export function toWav(samples, sampleRate, rate = 16_000) {
  const view = toPcm(samples, sampleRate, rate, 44);
  const bytes = view.byteLength - 44;
  const text = (at, value) => [...value].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + bytes, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, bytes, true);
  return new Blob([view], { type: 'audio/wav' });
}
