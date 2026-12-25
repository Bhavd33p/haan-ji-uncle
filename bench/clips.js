// Speaks each question once with Bulbul and keeps the clip, so every run hears the same audio.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createSarvam } from '../src/sarvam.js';
import { QUESTIONS } from './questions.js';

const CACHE = fileURLToPath(new URL('.cache/', import.meta.url));

export async function loadClips() {
  const sarvam = createSarvam({ apiKey: process.env.SARVAM_API_KEY });
  await mkdir(CACHE, { recursive: true });
  const clips = [];
  for (let i = 0; i < QUESTIONS.length; i += 5) {
    clips.push(...await Promise.all(QUESTIONS.slice(i, i + 5).map(async (question) => {
      const path = `${CACHE}${question.language}-${question.topic}.mp3`;
      const audio = await readFile(path).catch(async () => {
        const made = Buffer.from(await sarvam.speak(question.text, { speaker: 'mahesh_hi_documentary', language: question.language }), 'base64');
        await writeFile(path, made);
        return made;
      });
      return { ...question, audio: audio.toString('base64') };
    })));
  }
  return clips;
}
