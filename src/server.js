import { createAgent } from './agent.js';
import { createApp } from './app.js';
import { createCall } from './call.js';
import { createDetails } from './details.js';
import { createEarpiece } from './earpiece.js';
import { createIntroduction } from './introduction.js';
import { createLimits } from './limits.js';
import { createSarvam } from './sarvam.js';

const {
  SARVAM_API_KEY, PORT = 8081, WHISPER_VOICE = 'anand_hi_news', TRUST_PROXY,
  VOICE_AGENTS_API_KEY, VOICE_AGENTS_ORG, VOICE_AGENTS_WORKSPACE, VOICE_AGENTS_AGENT,
} = process.env;
if (!SARVAM_API_KEY) console.warn('SARVAM_API_KEY is empty: speech, scoring and answers will not work.');

const sarvam = createSarvam({ apiKey: SARVAM_API_KEY });
const app = createApp({
  sarvam,
  details: createDetails({ sarvam }),
  whisper: createEarpiece({ sarvam, voice: WHISPER_VOICE }),
  whisperVoice: WHISPER_VOICE,
  introduction: createIntroduction({ sarvam }),
  agent: createAgent({ apiKey: SARVAM_API_KEY }),
  call: createCall({ apiKey: VOICE_AGENTS_API_KEY, org: VOICE_AGENTS_ORG, workspace: VOICE_AGENTS_WORKSPACE, agent: VOICE_AGENTS_AGENT }),
  spend: createLimits(),
  trustProxy: TRUST_PROXY === '1',
});
app.listen(PORT, () => console.log(`Haan Ji Uncle is ready on port ${PORT}`));
