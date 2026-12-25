// Picks one of the numbered replies when the guest says only its number.
const NUMBERS = [
  ['1', 'one', 'ek', 'first', 'pehla', 'एक', 'वन', 'पहला', 'फर्स्ट'],
  ['2', 'two', 'do', 'second', 'doosra', 'दो', 'टू', 'दूसरा', 'सेकंड'],
  ['3', 'three', 'teen', 'third', 'teesra', 'तीन', 'थ्री', 'तीसरा', 'थर्ड'],
];
const FILLERS = new Set(['number', 'option', 'नंबर', 'नम्बर', 'ऑप्शन', 'the', 'wala', 'वाला']);

// Returns 0, 1 or 2, or null when it was anything other than a bare number.
export function numberSaid(heard) {
  const words = (heard ?? '').normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.filter((word) => !FILLERS.has(word)) ?? [];
  if (words.length === 0 || words.length > 3 || new Set(words).size > 1) return null;
  const index = NUMBERS.findIndex((forms) => forms.includes(words[0]));
  return index < 0 ? null : index;
}

// Short enough to follow while the family is waiting.
export function readAloud(options, language) {
  if (options.length === 1) return `${language === 'en-IN' ? 'You can say:' : 'आप कह सकते हैं:'} ${options[0].means}`;
  const numbers = language === 'en-IN' ? ['One.', 'Two.', 'Three.'] : ['एक।', 'दो।', 'तीन।'];
  return options.map(({ means }, i) => `${numbers[i]} ${means}`).join(' ');
}
