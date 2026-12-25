// A live conversation with the Sharma ji agent on Sarvam Voice Agents.
import { createPlayer } from './player.js';
import { setMood, showPerson } from './sharma.js';
import { $, api, explain, make, openMicrophone } from './ui.js';
import { toPcm } from './wav.js';

const RATE = 16_000;
const LIMIT_S = 300;
const CONNECT_MS = 15_000;
let call = null;

const encode = (view) => btoa(Array.from(new Uint8Array(view.buffer), (byte) => String.fromCharCode(byte)).join(''));
const decode = (text) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function addLine(role, text) {
  if (!text?.trim()) return;
  const box = $('transcript');
  box.append(make('li', { textContent: text, className: role === 'user' ? 'you' : '' }));
  box.scrollTop = box.scrollHeight;
}

function end(message, problem = '') {
  if (!call) return;
  const { socket, stream, context, player, timer, connecting, isStarted } = call;
  call = null;
  clearInterval(timer);
  clearTimeout(connecting);
  stream?.getTracks().forEach((track) => track.stop());
  context?.close();
  player.stop();
  if (socket) { socket.onclose = socket.onerror = socket.onmessage = null; socket.close(); }
  $('callStatus').textContent = message;
  $('callError').textContent = problem;
  $('mute').hidden = $('hangUp').hidden = true;
  $('callAgain').hidden = $('callBack').hidden = false;
  setMood(isStarted ? 65 : 50);
}

// He has picked up. Some calls send his voice before saying they are connected.
function pickUp(current) {
  if (current.isStarted) return;
  clearTimeout(current.connecting);
  current.isStarted = true;
  $('callStatus').textContent = 'You are with Sharma ji';
  const started = Date.now();
  current.timer = setInterval(() => {
    const seconds = Math.floor((Date.now() - started) / 1000);
    $('callTime').textContent = `${clock(seconds)} of ${clock(LIMIT_S)}`;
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
    case 'server.event.transcription': addLine(message.role, message.content); break;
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

async function start() {
  if (call) return;
  const current = { player: createPlayer(RATE), isStarted: false, isMuted: false };
  call = current;
  showPerson('father');
  current.player.unlock();
  for (const id of ['entry', 'callAgain', 'callBack']) $(id).hidden = true;
  $('call').hidden = $('mute').hidden = $('hangUp').hidden = false;
  $('mute').textContent = 'Mute';
  $('mute').ariaPressed = 'false';
  $('callStatus').textContent = 'Calling Sharma ji…';
  $('callTime').textContent = $('callError').textContent = '';
  $('transcript').replaceChildren();
  try {
    current.stream = await openMicrophone({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
    if (call !== current) return void current.stream.getTracks().forEach((track) => track.stop());
    current.stream.getAudioTracks()[0].onended = () => { if (call === current) end('The call ended', 'The microphone was disconnected.'); };
    const { url } = await api('/api/call', { method: 'POST' });
    current.context = new AudioContext();
    await current.context.audioWorklet.addModule('capture-worklet.js');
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
        const samples = current.isMuted ? new Float32Array(data.length) : data;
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

$('callStart').onclick = $('callAgain').onclick = start;
$('hangUp').onclick = () => end('You hung up');
$('mute').onclick = () => {
  if (!call) return;
  call.isMuted = !call.isMuted;
  $('mute').textContent = call.isMuted ? 'Unmute' : 'Mute';
  $('mute').ariaPressed = String(call.isMuted);
};
addEventListener('pagehide', () => end('The call ended'));
api('/api/call').then(({ ready }) => { $('callChoice').hidden = !ready; }).catch(() => {});
