// Asks the running app every question by voice and reports accuracy and speed. Usage: npm run bench
import { loadClips } from './clips.js';
import { FACTS } from './questions.js';

const APP = process.env.APP_URL ?? `http://localhost:${process.env.PORT ?? 8081}`;
const AT_ONCE = 2;
// Each question takes two or three chat requests, and Sarvam allows 50 a minute.
const PAIR_MS = 3000;

async function ask({ audio, language, topic, basis }) {
  const started = performance.now();
  const response = await fetch(`${APP}/api/earpiece`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ audio, type: 'audio/mpeg', facts: FACTS, speaksAs: 'man', understands: 'en-IN' }),
  });
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  const reader = response.body.getReader();
  const times = {};
  const head = [];
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    if (!times.words) {
      head.push(...part.value);
      const split = head.indexOf(10);
      if (split < 0) continue;
      times.words = performance.now() - started;
      if (head.length > split + 1) times.voice = times.words;
    } else times.voice ??= performance.now() - started;
  }
  const result = JSON.parse(Buffer.from(head.slice(0, head.indexOf(10))).toString());
  return { language, topic, ...result, ...times, ok: result.kind === (basis ? 'answer' : 'question') && Boolean(times.voice) };
}

const at = (values, share) => { const sorted = values.filter(Boolean).sort((a, b) => a - b); return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]); };

const clips = await loadClips();
const results = [];
for (let i = 0; i < clips.length; i += AT_ONCE) {
  const [answers] = await Promise.all([Promise.all(clips.slice(i, i + AT_ONCE).map(ask)), new Promise((resolve) => { setTimeout(resolve, PAIR_MS); })]);
  results.push(...answers);
}

console.log('| Language | Right | Words shown, median ms | Voice starts, median ms |\n|---|---|---|---|');
const row = (name, rows) => console.log(`| ${name} | ${rows.filter((r) => r.ok).length}/${rows.length} | ${at(rows.map((r) => r.words), 0.5)} | ${at(rows.map((r) => r.voice), 0.5)} |`);
for (const language of new Set(results.map((r) => r.language))) row(language, results.filter((r) => r.language === language));
row('All', results);
console.log(`\nVoice starts, 95th percentile: ${at(results.map((r) => r.voice), 0.95)} ms`);
for (const r of results.filter((result) => !result.ok)) console.log(`Missed ${r.language} ${r.topic}: heard "${r.heard}", got ${r.kind ?? 'nothing'} "${r.line ?? ''}"`);
