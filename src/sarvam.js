import { voiceFor } from '../public/languages.js';

const BASE = 'https://api.sarvam.ai';
export const SAMPLE_RATE = 24_000;

export class SarvamError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// `fetchImpl` is injectable so tests never touch the network.
export function createSarvam({ apiKey, fetchImpl = fetch, timeoutMs = 20_000, retryMs = 1200 }) {
  async function send(path, body, isRetry = false) {
    if (!apiKey) throw new SarvamError('SARVAM_API_KEY is not set', 401);
    const isForm = body instanceof FormData;
    const response = await fetchImpl(BASE + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'api-subscription-key': apiKey, ...(isForm || !body ? {} : { 'content-type': 'application/json' }) },
      body: isForm || !body ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Limits refill every second, so one short wait usually gets through.
    if (response.status === 429 && !isRetry) {
      await new Promise((resolve) => { setTimeout(resolve, retryMs); });
      return send(path, body, true);
    }
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new SarvamError(detail.error?.message ?? `Sarvam returned ${response.status}`, response.status);
    }
    return response;
  }
  const post = async (path, body) => (await send(path, body)).json();

  function fileForm(file, mimeType) {
    const type = mimeType.split(';')[0];
    const form = new FormData();
    form.append('file', new Blob([file], { type }), `file.${type.split('/')[1]}`);
    return form;
  }

  return {
    // Opens connections ahead of a question, because the first request after a quiet spell is slower.
    async warm() {
      await Promise.allSettled([1, 2].map(async () => (await send('/v2/models')).arrayBuffer()));
    },

    async transcribe(audio, mimeType, language = 'unknown') {
      const form = fileForm(audio, mimeType);
      form.append('model', 'saaras:v4');
      form.append('mode', 'transcribe');
      form.append('language_code', language);
      const result = await post('/speech-to-text', form);
      return { text: result.transcript ?? '', language: result.language_code ?? null };
    },

    // The model occasionally returns broken JSON, so one bad reply is asked for again.
    async chatJson({ system, user, name, schema, maxTokens = 600, temperature, model = 'sarvam-105b-conversations' }) {
      for (let attempt = 1; ; attempt += 1) {
        const result = await post('/v2/chat/completions', {
          model,
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          max_tokens: maxTokens,
          temperature,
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

    // Raw 16-bit mono samples that start arriving before the whole line has been made.
    async speakStream(text, { speaker, language = 'hi-IN', pace = 1 }) {
      const response = await send('/text-to-speech/stream', {
        text: text.slice(0, 2500),
        model: 'bulbul:v4-flash',
        language_code: voiceFor(language),
        speaker,
        pace,
        output_audio_codec: 'linear16',
        speech_sample_rate: SAMPLE_RATE,
      });
      return response.body;
    },

    async translate(text, from, to, speaksAs) {
      const result = await post('/translate', {
        input: text.slice(0, 2000), source_language_code: from, target_language_code: to, model: 'sarvam-translate:v1',
        ...(speaksAs && { speaker_gender: speaksAs === 'woman' ? 'Female' : 'Male' }),
      });
      return result.translated_text;
    },

    // Turns up to 30 seconds of someone talking into the JSON that the rules describe.
    async dictate(audio, mimeType, rules) {
      const form = fileForm(audio, mimeType);
      form.append('output_rules', rules);
      const { output } = await post('/v2/dictate', form);
      if (!output?.text || output.degraded) throw new SarvamError('Dictate could not finish', 502);
      return JSON.parse(output.text.replace(/^```(?:json)?|```$/g, ''));
    },

    async extract(file, mimeType, schema, { pollMs = 1000, attempts = 60 } = {}) {
      const form = fileForm(file, mimeType);
      form.append('schema', JSON.stringify(schema));
      const { job_id: id } = await post('/doc-ai/v1/job/extract', form);
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const { status } = await post(`/doc-ai/v1/job/${id}/status`);
        if (status === 'completed' || status === 'partially_completed') return (await post(`/doc-ai/v1/job/${id}/results`)).result;
        if (status === 'failed' || status === 'rejected') throw new SarvamError(`Document ${status}`, 502);
        await new Promise((resolve) => setTimeout(resolve, pollMs));
      }
      throw new SarvamError('The document took too long', 504);
    },

    // Content Studio dubbing: translates a recording and speaks it in the same person's voice.
    async dub(wav, from, to) {
      const { data } = await post('/dubbing/jobs', {
        src_lang: from, target_langs: [to], export_options: ['audio', 'srt'], voice_cloning: true, num_speakers: 1, register: 'modern-colloquial', job_name: 'introduction.wav',
      });
      const upload = await fetchImpl(data.upload_url, {
        method: 'PUT', headers: { 'content-type': 'audio/wav', 'x-ms-blob-type': 'BlockBlob' }, body: wav, signal: AbortSignal.timeout(timeoutMs),
      });
      if (!upload.ok) throw new SarvamError('The recording could not be uploaded', upload.status);
      await post(`/dubbing/jobs/${data.job_id}/start`, {});
      return data.job_id;
    },

    async dubbed(job) {
      const [live, exported] = await Promise.all(['live-status', 'export-status'].map((path) => post(`/dubbing/jobs/${job}/${path}`)));
      const files = exported.data?.exports ?? exported.data ?? [];
      const find = (type) => (Array.isArray(files) ? files : []).find((file) => file.export_type === type);
      const [audio, words] = [find('audio'), find('srt')];
      if (['failed', 'partial_failure', 'deleted'].includes(live.data?.status) || audio?.status === 'failed') return { status: 'failed' };
      if (audio?.status !== 'completed' || !['completed', 'failed'].includes(words?.status)) return { status: 'working' };
      const subtitles = words.download_url ? await (await fetchImpl(words.download_url)).text().catch(() => '') : '';
      const text = subtitles.split(/\r?\n/).filter((line) => line.trim() && !/^\d+$|-->/.test(line.trim())).join(' ');
      return { status: 'done', audio: audio.download_url, text };
    },
  };
}
