// A live conversation with the Sharma ji agent on Sarvam Voice Agents.
import { api, explain, openMicrophone } from './api.js';
import { decode, encode } from './base64.js';
import { createPlayer } from './player.js';
import { createStore } from './store.js';
import { toPcm } from './wav.js';

const RATE = 16_000;
const LIMIT_S = 300;
const CONNECT_MS = 15_000;
const IDLE = { isOpen: false, isLive: false, isMuted: false, status: '', time: '', problem: '', mood: 50, lines: [] };
export const store = createStore(IDLE);
const { get, set } = store;
let call = null;

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function end(status, problem = '') {
  if (!call) return;
  const { socket, stream, context, player, timer, connecting, isStarted } = call;
  call = null;
  clearInterval(timer);
  clearTimeout(connecting);
  stream?.getTracks().forEach((track) => track.stop());
  context?.close();
  player.stop();
  if (socket) { socket.onclose = socket.onerror = socket.onmessage = null; socket.close(); }
  set({ status, problem, isLive: false, mood: isStarted ? 65 : 50 });
}

// He has picked up. Some calls send his voice before saying they are connected.
function pickUp(current) {
  if (current.isStarted) return;
  clearTimeout(current.connecting);
  current.isStarted = true;
  set({ status: 'You are with Sharma ji' });
  const started = Date.now();
  current.timer = setInterval(() => {
    const seconds = Math.floor((Date.now() - started) / 1000);
    set({ time: `${clock(seconds)} of ${clock(LIMIT_S)}` });
    if (seconds >= LIMIT_S) end('Time is up. Sharma ji has another guest.');
  }, 500);
}

function receive(current, message) {
  switch (message.type) {
    case 'server.action.interaction_connected': pickUp(current); break;
    case 'server.media.audio_chunk':
      pickUp(current);
      current.voice ??= current.player.start();
      current.voice.push(decode(message.audio_base64), message.sample_rate);
      break;
    case 'server.event.user_interrupt':
      current.player.stop();
      current.voice = null;
      break;
    case 'server.event.transcription':
      if (message.content?.trim()) set({ lines: [...get().lines, { isGuest: message.role === 'user', text: message.content }] });
      break;
    case 'server.system.ping':
      current.send({ type: 'client.system.pong', event_id: message.event_id });
      break;
    case 'server.action.interaction_end':
      // Lets his goodbye finish playing.
      setTimeout(() => { if (call === current) end('Sharma ji has said goodbye'); }, current.player.left() * 1000 + 300);
      break;
    default:
  }
}

export async function start() {
  if (call) return;
  const current = { player: createPlayer(RATE), isStarted: false };
  call = current;
  current.player.unlock();
  set({ ...IDLE, isOpen: true, isLive: true, status: 'Calling Sharma ji…' });
  try {
    current.stream = await openMicrophone({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
    if (call !== current) return void current.stream.getTracks().forEach((track) => track.stop());
    current.stream.getAudioTracks()[0].onended = () => { if (call === current) end('The call ended', 'The microphone was disconnected.'); };
    const { url } = await api('/api/call', { method: 'POST' });
    current.context = new AudioContext();
    await current.context.audioWorklet.addModule('/capture-worklet.js');
    if (call !== current) return void current.context.close();
    const socket = new WebSocket(url);
    current.socket = socket;
    current.send = (message) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ origin: 'client', timestamp: Date.now() / 1000, ...message }));
    };
    current.connecting = setTimeout(() => end('He did not pick up', 'The call could not connect. Try again.'), CONNECT_MS);
    socket.onopen = () => {
      current.send({ type: 'client.action.interaction_start' });
      const capture = new AudioWorkletNode(current.context, 'capture', { numberOfOutputs: 0 });
      capture.port.onmessage = ({ data }) => {
        // Silence is sent while muted, so he knows the line is still open.
        const samples = get().isMuted ? new Float32Array(data.length) : data;
        current.send({ type: 'client.media.audio_chunk', audio_base64: encode(toPcm(samples, current.context.sampleRate, RATE)), format: 'audio/wav', sample_rate: RATE });
      };
      current.context.createMediaStreamSource(current.stream).connect(capture);
    };
    socket.onmessage = ({ data }) => {
      let message;
      try { message = JSON.parse(data); } catch { return; }
      receive(current, message);
    };
    socket.onclose = () => end(current.isStarted ? 'The call ended' : 'He did not pick up', current.isStarted ? '' : 'The call could not connect. Try again.');
  } catch (error) {
    if (call === current) end('The call did not start', explain(error));
  }
}
export const hangUp = () => end('You hung up');
export const toggleMute = () => set({ isMuted: !get().isMuted });
export function close() { end('The call ended'); set(IDLE); }
addEventListener('pagehide', () => end('The call ended'));
