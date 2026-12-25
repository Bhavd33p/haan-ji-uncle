import { HttpError } from './http.js';
import { isLanguage } from './earpiece.js';

const readable = (work) => work.catch(() => null);

// Shows what an answer means and how to say it. A different model from the one that wrote the answer does the
// translating, so a wrong answer is easier to notice. It runs after the whisper and never delays it.
export async function explainAnswer(sarvam, { heard, line, language, understands }) {
  if (!isLanguage(language)) throw new HttpError(400, 'Unknown language');
  const own = understands === 'en-IN' ? 'en-IN' : 'hi-IN';
  const [question, answer] = [heard, line].map((text) => String(text ?? '').slice(0, 800));
  const foreign = language !== own;
  const [asked, means, sayAs] = await Promise.all([
    foreign && question ? readable(sarvam.translate(question, language, own)) : null,
    foreign && answer ? readable(sarvam.translate(answer, language, own)) : null,
    language !== 'en-IN' && answer ? readable(sarvam.romanise(answer, language)) : null,
  ]);
  return { asked, means, sayAs };
}
