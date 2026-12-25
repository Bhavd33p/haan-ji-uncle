import { createApp } from './app.js';
import { createDetails } from './details.js';
import { createEarpiece } from './earpiece.js';
import { createFather } from './father.js';
import { createSarvam } from './sarvam.js';

const { SARVAM_API_KEY, PORT = 8081, FATHER_VOICE = 'mahesh_hi_documentary', WHISPER_VOICE = 'anand_hi_news' } = process.env;
if (!SARVAM_API_KEY) console.warn('SARVAM_API_KEY is empty: typed answers work, but speech, scoring and reactions will not.');

const sarvam = createSarvam({ apiKey: SARVAM_API_KEY });
createApp({ sarvam, details: createDetails({ sarvam }), father: createFather({ sarvam, voice: FATHER_VOICE }), whisper: createEarpiece({ sarvam, voice: WHISPER_VOICE }) })
  .listen(PORT, () => console.log(`Rishta Simulator is ready on port ${PORT}`));
