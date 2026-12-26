import { useEffect, useRef, useState } from 'react';
import { DownloadIcon, LightbulbIcon, MicIcon, SquareIcon } from 'lucide-react';
import { Layout, mount } from '@/components/layout';
import { Labelled, LanguageSelect, Lead, Note, Page, Title } from '@/components/parts';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { api, explain } from '@/lib/api';
import { createRecorder } from '@/lib/record';
import { toWav } from '@/lib/wav';

const LIMIT_MS = 28_000;
const RATE = 24_000;
const POLL_MS = 4000;
const TRIES = 75;
const SPOKEN = ['hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'en-IN'];
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function asWav(blob) {
  const context = new OfflineAudioContext(1, 1, RATE);
  const audio = await context.decodeAudioData(await blob.arrayBuffer()).catch(() => { throw new Error('That recording could not be read. Try again.'); });
  const samples = audio.getChannelData(0);
  if (!samples.some((value) => Math.abs(value) > 0.02)) throw new Error('No voice was heard. Check your microphone and try again.');
  return toWav(samples, audio.sampleRate, RATE);
}

async function poll(job, onProgress) {
  let misses = 0;
  for (let tries = 1; tries <= TRIES; tries += 1) {
    await wait(POLL_MS);
    onProgress(Math.min(95, (tries / 16) * 100));
    try {
      const result = await api(`/api/introduction/${job}`);
      misses = 0;
      if (result.status === 'failed') throw Object.assign(new Error('It could not be made. Try again somewhere quieter.'), { final: true });
      if (result.status === 'done') return result;
    } catch (error) {
      // One dropped request should not lose a recording that is still being made.
      misses += 1;
      if (error.final || misses > 3) throw error;
    }
  }
  throw new Error('It is taking too long. Try again later.');
}

function Introduction() {
  const [from, setFrom] = useState('en-IN');
  const [to, setTo] = useState('hi-IN');
  const [isOwn, setOwn] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [progress, setProgress] = useState(null);
  const [status, setStatus] = useState('');
  const [result, setResult] = useState(null);
  const [recorder] = useState(createRecorder);
  const tick = useRef(null);
  const isMaking = phase === 'making';

  useEffect(() => {
    if (!isMaking) return undefined;
    const warn = (event) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [isMaking]);

  async function make(blob) {
    setPhase('making');
    setResult(null);
    try {
      setStatus('Sending…');
      const query = new URLSearchParams({ from, to, own: 'yes' });
      const { job } = await api(`/api/introduction?${query}`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: await asWav(blob) });
      setStatus('Making it in your voice. This takes about a minute, so keep this page open.');
      setProgress(3);
      const { audio, text } = await poll(job, setProgress);
      setProgress(100);
      setResult({ audio, text, language: to });
      setStatus('Ready. Listen to it before you send it.');
    } catch (error) {
      setProgress(null);
      setStatus(explain(error));
    } finally {
      setPhase('idle');
    }
  }
  function record() {
    if (!isOwn) { tick.current.focus(); return setStatus('Tick the box first: record only your own voice.'); }
    if (from === to) return setStatus('Choose two different languages.');
    return recorder.toggle({
      limitMs: LIMIT_MS,
      onStart() { setPhase('recording'); setProgress(0); setStatus('Introduce yourself. You have 28 seconds.'); },
      onTick: (share) => setProgress(share * 100),
      onStop: () => setPhase('idle'),
      onDone: make,
      onFail(error) { setPhase('idle'); setProgress(null); setStatus(explain(error)); },
    });
  }

  return (
    <Layout page="introduction">
      <Page>
        <Title>Say namaste in their language</Title>
        <Lead>Introduce yourself once. You get it back in their language, in your own voice, ready to send before you meet.</Lead>
        <Card className="mt-7">
          <CardContent className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled label="I will speak"><LanguageSelect only={SPOKEN} value={from} onChange={setFrom} disabled={phase !== 'idle'} /></Labelled>
              <Labelled label="They speak"><LanguageSelect only={SPOKEN} value={to} onChange={setTo} disabled={phase !== 'idle'} /></Labelled>
            </div>
            <Alert className="border-marigold bg-marigold/20"><LightbulbIcon /><AlertTitle className="text-base">Not sure what to say?</AlertTitle><AlertDescription className="text-base text-foreground">Your name, what you do, who is at home, one thing you enjoy, and that you look forward to meeting them.</AlertDescription></Alert>
            <div className="flex items-start gap-3">
              <Checkbox ref={tick} id="own" checked={isOwn} onCheckedChange={(value) => setOwn(value === true)} className="mt-0.5 size-6" />
              <Label htmlFor="own" className="text-base leading-snug">This is my own voice, and I agree to it being copied for this recording</Label>
            </div>
            <Button size="lg" onClick={record} disabled={isMaking} variant={phase === 'recording' ? 'destructive' : 'default'}>{phase === 'recording' ? <><SquareIcon />Stop and make it</> : <><MicIcon />Record my introduction</>}</Button>
            {progress !== null && <Progress value={progress} aria-label={phase === 'recording' ? 'Time used' : 'Progress'} />}
            <p role="status" className="min-h-7 font-semibold">{status}</p>
          </CardContent>
        </Card>
        {result && (
          <Card className="mt-5 bg-secondary">
            <CardContent className="grid gap-4">
              <audio controls src={result.audio} className="w-full" />
              <p lang={result.language} className="text-xl leading-snug">{result.text}</p>
              <Button asChild><a href={result.audio} download="introduction.wav"><DownloadIcon />Save the recording</a></Button>
              <Note>Save it now. The link stops working after a few hours. Ask someone who speaks the language to check it before you send it.</Note>
            </CardContent>
          </Card>
        )}
        <Note className="mt-5">The recording goes to Sarvam to be copied and translated.</Note>
      </Page>
    </Layout>
  );
}
mount(<Introduction />);
