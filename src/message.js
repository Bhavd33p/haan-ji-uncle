// A short, kind message to the family after the meeting, in their language. The guest reads it and sends it themselves.
import { isLanguage, languageName } from '../public/languages.js';
import { HttpError } from './http.js';

// Fixed wording: what someone sends a family is not the place for a model to improvise.
const WISHES = {
  yes: 'Namaste. I was happy to meet you all. I would like to meet again soon.',
  time: 'Namaste. I was happy to meet you all. I need a little more time to think. I will give you my answer myself.',
  no: 'Namaste. Thank you for meeting me. After thinking about it, I have decided not to take this further. I wish you and your family well.',
  ask: 'Namaste. I have not heard from you since we met. Please tell me what you have decided. I will respect your answer, whether it is yes or no.',
};
const schema = { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false };

export async function writeMessage(sarvam, { wish, language, understands, speaksAs }) {
  if (!Object.hasOwn(WISHES, wish)) throw new HttpError(400, 'Choose what you want to say');
  const own = understands === 'en-IN' ? 'en-IN' : 'hi-IN';
  const written = isLanguage(language) ? language : own;
  const { text } = written === 'en-IN' ? { text: WISHES[wish] } : await sarvam.chatJson({
    system: `Translate this message from a guest to a family into natural, warm, respectful spoken ${languageName(written)}, in its own script. Keep every sentence and its exact meaning, and add nothing. "I" stays "I". In languages with gendered verbs, the guest is a ${speaksAs === 'woman' ? 'woman' : 'man'}.`,
    user: WISHES[wish],
    name: 'message',
    schema,
    maxTokens: 500,
    temperature: 0,
  });
  if (!text?.trim()) throw new HttpError(502, 'It could not be written. Try again.');
  const means = written === own ? null : await sarvam.translate(text, written, own).catch(() => null);
  return { text: text.trim(), means, language: written };
}
