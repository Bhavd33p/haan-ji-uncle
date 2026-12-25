// Fills in the guest's details from a biodata or from them talking. They check the result before it is used.
import { readFacts } from './earpiece.js';

const FIELDS = {
  name: 'Full name of the person this biodata is about',
  phone: 'Their own phone number, or empty',
  work: 'Their job, employer and years of experience',
  income: 'Their income exactly as written, with its currency and period',
  home: 'City they live in, and if the home is owned or rented',
  family: 'Parents, brothers and sisters, and what they do',
  plans: 'Their plans for the future',
  habits: 'Food, smoking, drinking, hobbies',
  personal: 'Cooking and housework, wish for children, health conditions and earlier marriages, only if stated',
  other: 'Age, height, education and anything else a family would ask',
};
const RULES = 'Use only what is stated. Leave a field empty when it is not stated. Never guess. Write short phrases in English.';
const schema = {
  type: 'object',
  properties: Object.fromEntries(Object.entries(FIELDS).map(([id, description]) => [id, { type: 'string', description: `${description}. ${RULES}` }])),
};
const EMPTY = /^(null|none|n\/?a|not (stated|given|mentioned|specified)|empty|unknown|-+)\.?$/i;

function tidy(found) {
  const text = Object.fromEntries(Object.keys(FIELDS).map((id) => {
    const value = Array.isArray(found?.[id]) ? found[id].join(', ') : String(found?.[id] ?? '').trim();
    return [id, EMPTY.test(value) ? '' : value];
  }));
  return { ...readFacts(text), ...(text.phone && { phone: text.phone.slice(0, 20) }) };
}

export const createDetails = ({ sarvam }) => ({
  fromDocument: async (file, type) => tidy(await sarvam.extract(file, type, schema)),
  fromVoice: async (audio, type) => tidy(await sarvam.dictate(audio, type, `Return only a JSON object with these string fields:\n${
    Object.entries(FIELDS).map(([id, description]) => `"${id}": ${description}`).join('\n')}\nThe speaker is describing themselves. ${RULES}`)),
});
