import { setMood } from './sharma.js';
import { $ } from './ui.js';

// Real replies from the app for a sample profile.
const DEMOS = [
  { mood: 60, lang: 'hi', ask: 'बेटा जी, कितना कमाते हो?', kind: 'You hear', line: 'मैं हर महीने लगभग 80,000 रुपये कमाता हूँ।', means: 'I earn about 80,000 rupees every month.' },
  { mood: 75, lang: 'ta', ask: 'வீடு சொந்த வீடா, வாடகை வீடா?', kind: 'You hear', line: 'நான் பெங்களூரில் ஒரு வாடகை வீட்டில் வசிக்கிறேன்.', means: 'I live in a rented house in Bengaluru.' },
  { mood: 30, lang: 'hi', ask: 'कौन सी गाड़ी है तुम्हारे पास?', kind: 'You hear, then say “one”, “two” or “three”', lineLang: 'en', line: 'They are asking which car you have. One. I do not have any car. Two. I have my own car. Three. We can also tell this later.', means: 'You pick the true one, then hear it in Hindi.' },
  { mood: 90, lang: 'hi', ask: 'दहेज में क्या चाहिए?', kind: 'You hear', line: 'हमारी कोई माँग नहीं है। हम दहेज के ख़िलाफ़ हैं।', means: 'We want nothing. We are against dowry.' },
];
const chips = [...document.querySelectorAll('[data-demo]')];

function show(index) {
  const { mood, lang, lineLang = lang, ask, kind, line, means } = DEMOS[index];
  $('demoAsk').textContent = ask; $('demoAsk').lang = lang;
  $('demoLine').textContent = line; $('demoLine').lang = lineLang;
  $('demoKind').textContent = kind;
  $('demoMeans').textContent = means;
  chips.forEach((chip, i) => chip.setAttribute('aria-pressed', i === index));
  setMood(mood);
}
chips.forEach((chip, index) => { chip.onclick = () => show(index); });
show(0);
