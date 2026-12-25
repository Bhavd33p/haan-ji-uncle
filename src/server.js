import { createApp } from './app.js';
import { createFather } from './father.js';
import { createSarvam } from './sarvam.js';

const { SARVAM_API_KEY, PORT = 8081, FATHER_VOICE = 'mahesh_hi_documentary' } = process.env;
if (!SARVAM_API_KEY) console.warn('SARVAM_API_KEY is empty: typed answers work, but speech, scoring and reactions will not.');

const sarvam = createSarvam({ apiKey: SARVAM_API_KEY });
createApp({ sarvam, father: createFather({ sarvam, voice: FATHER_VOICE }) })
  .listen(PORT, () => console.log(`Rishta Simulator is ready on port ${PORT}`));
