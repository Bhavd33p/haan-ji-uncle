// Every language the app knows, shared by the browser and the server.
// `voice` marks one that Sarvam has no public voice for yet: a neighbouring language's voice reads it, with that accent.
export const LANGUAGES = {
  'hi-IN': { name: 'Hindi' }, 'en-IN': { name: 'English' }, 'bn-IN': { name: 'Bengali' }, 'ta-IN': { name: 'Tamil' },
  'te-IN': { name: 'Telugu' }, 'mr-IN': { name: 'Marathi' }, 'gu-IN': { name: 'Gujarati' }, 'kn-IN': { name: 'Kannada' },
  'ml-IN': { name: 'Malayalam' }, 'pa-IN': { name: 'Punjabi' }, 'od-IN': { name: 'Odia' },
  'as-IN': { name: 'Assamese', voice: 'bn-IN' }, 'ur-IN': { name: 'Urdu', voice: 'hi-IN' }, 'ne-IN': { name: 'Nepali', voice: 'hi-IN' },
  'mai-IN': { name: 'Maithili', voice: 'hi-IN' }, 'kok-IN': { name: 'Konkani', voice: 'hi-IN' },
  'doi-IN': { name: 'Dogri', voice: 'hi-IN' }, 'sd-IN': { name: 'Sindhi', voice: 'hi-IN' },
};
// The ones with their own voice, which are also the ones the practice family speaks.
export const PRACTICE = Object.keys(LANGUAGES).filter((code) => !LANGUAGES[code].voice);
export const isLanguage = (code) => Object.hasOwn(LANGUAGES, code);
// The language the guest understands, which has to be one the app can speak well.
export const ownLanguage = (code) => (PRACTICE.includes(code) ? code : 'hi-IN');
export const languageName = (code) => LANGUAGES[code]?.name;
export const voiceFor = (code) => LANGUAGES[code]?.voice ?? code;
