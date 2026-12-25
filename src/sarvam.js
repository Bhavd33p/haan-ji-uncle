const BASE = 'https://api.sarvam.ai';

export class SarvamError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// `fetchImpl` is injectable so tests never touch the network.
export function createSarvam({ apiKey, fetchImpl = fetch, timeoutMs = 20_000 }) {
  async function post(path, body) {
    if (!apiKey) throw new SarvamError('SARVAM_API_KEY is not set', 401);
    const isForm = body instanceof FormData;
    const response = await fetchImpl(BASE + path, {
      method: 'POST',
      headers: { 'api-subscription-key': apiKey, ...(isForm ? {} : { 'content-type': 'application/json' }) },
      body: isForm ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new SarvamError(detail.error?.message ?? `Sarvam returned ${response.status}`, response.status);
    }
    return response.json();
  }

  return {
    async transcribe(audio, mimeType, language = 'unknown') {
      const form = new FormData();
      const type = mimeType.split(';')[0];
      form.append('file', new Blob([audio], { type }), `clip.${type.split('/')[1]}`);
      form.append('model', 'saaras:v4');
      form.append('mode', 'transcribe');
      form.append('language_code', language);
      const result = await post('/speech-to-text', form);
      return { text: result.transcript ?? '', language: result.language_code ?? null };
    },

    // The model occasionally returns broken JSON, so one bad reply is asked for again.
    async chatJson({ system, user, name, schema, maxTokens = 600 }) {
      for (let attempt = 1; ; attempt += 1) {
        const result = await post('/v2/chat/completions', {
          model: 'sarvam-105b-conversations',
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          max_tokens: maxTokens,
          response_format: { type: 'json_schema', json_schema: { name, schema, strict: true } },
        });
        try {
          return JSON.parse(result.choices[0].message.content);
        } catch (error) {
          if (attempt === 2) throw new SarvamError(`Unreadable reply: ${error.message}`, 502);
        }
      }
    },

    // Prism answers yes/no questions with a probability from 0 to 1.
    async decide(state, questions) {
      const result = await post('/v2/systemone', {
        model: 'sarvam-prism',
        state,
        questions: Object.fromEntries(
          Object.entries(questions).map(([id, instructions]) => [id, { type: 'noul', instructions }]),
        ),
      });
      return Object.fromEntries(Object.keys(questions).map((id) => [id, result.answers[id].noul]));
    },

    async speak(text, { speaker, language = 'hi-IN', pace = 1 }) {
      const result = await post('/text-to-speech', {
        text: text.slice(0, 2500),
        model: 'bulbul:v4-flash',
        language_code: language,
        speaker,
        pace,
        output_audio_codec: 'mp3',
      });
      return result.audios.join('');
    },
  };
}
