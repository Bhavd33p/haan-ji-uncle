import { useEffect, useRef, useState } from 'react';
import { Volume2Icon } from 'lucide-react';
import { Layout, mount } from '@/components/layout';
import { Culture } from '@/components/culture';
import { Labelled, LanguageSelect, Lead, Note, Page, Title } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { api, explain } from '@/lib/api';
import { createHear } from '@/lib/hear';

const POLL_MS = 2000;
const TRIES = 45;
const EXAMPLES = [['Madurai', 'ta-IN', 'Tamil'], ['Kolkata', 'bn-IN', 'Bengali'], ['Kolhapur', 'mr-IN', 'Marathi']];
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function finish(job, onProgress) {
  let misses = 0;
  for (let tries = 1; tries <= TRIES; tries += 1) {
    await wait(POLL_MS);
    onProgress(tries);
    let result;
    try {
      result = await api(`/api/visit/${job}`);
      misses = 0;
    } catch (error) {
      // One dropped request should not lose work that is still going on.
      misses += 1;
      if (misses > 3) throw error;
      continue;
    }
    if (result.status === 'done') return result;
    if (result.status === 'unknown') throw new Error('That place was not found. Check the spelling, or try the state.');
    if (result.status === 'failed') throw new Error('The search did not finish. Try again.');
  }
  throw new Error('It is taking too long. Try again in a minute.');
}

const Phrase = ({ phrase, language, onHear }) => (
  <div className="flex items-center justify-between gap-4 rounded-lg bg-secondary p-4">
    <div>
      <p lang={language} className="text-xl leading-snug font-semibold">{phrase.say}</p>
      <p>{phrase.sounds_like}</p>
      <Note>{phrase.means}</Note>
    </div>
    <Button type="button" variant="outline" size="sm" aria-label={`Hear it: ${phrase.means}`} onClick={() => onHear(phrase.say, language)}><Volume2Icon />Hear it</Button>
  </div>
);
const Block = ({ title, children }) => <Card className="gap-3"><CardHeader><CardTitle className="font-title text-xl"><h2>{title}</h2></CardTitle></CardHeader><CardContent className="grid gap-3">{children}</CardContent></Card>;

function Guide({ guide, sources, place, language, onHear }) {
  const top = useRef(null);
  useEffect(() => top.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), []);
  const lists = [['Take with you', guide.bring], [`Ask them about ${place}`, guide.talk_about], ['When food comes', guide.table]].filter(([, items]) => items.length);
  return (
    <div ref={top} className="mt-6 grid scroll-mt-4 gap-4">
      <Block title="At the door"><Phrase phrase={guide.greeting} language={language} onHear={onHear} /><p>{guide.how}</p></Block>
      {lists.map(([title, items]) => <Block key={title} title={title}><ul className="list-disc space-y-1.5 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul></Block>)}
      <Block title="Three lines to learn">{guide.phrases.map((phrase) => <Phrase key={phrase.say} phrase={phrase} language={language} onHear={onHear} />)}</Block>
      {sources.length > 0 && <Block title="Pages it read"><ul className="space-y-1.5">{sources.map(({ title, url }) => <li key={url}><a className="break-words underline" href={url} target="_blank" rel="noopener noreferrer">{title}</a></li>)}</ul></Block>}
    </div>
  );
}

function Prepare() {
  const [place, setPlace] = useState('');
  const [language, setLanguage] = useState('hi-IN');
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [{ hear }] = useState(() => createHear((error) => setStatus(explain(error))));
  const isBusy = progress !== null;

  async function prepare(where, spoken) {
    setResult(null);
    setProgress(3);
    setStatus(`Searching the web for ${where}. This takes about 25 seconds.`);
    try {
      const { job } = await api('/api/visit', { json: { place: where, language: spoken } });
      const found = await finish(job, (tries) => {
        setProgress(Math.min(95, (tries / 14) * 100));
        if (tries === 4) setStatus('Reading about the food, sweets and places people are proud of…');
        if (tries === 9) setStatus('Writing your guide…');
      });
      setResult({ ...found, place: where, language: spoken });
      setStatus('Ready. Tap a line to hear how it sounds.');
    } catch (error) {
      setStatus(explain(error));
    } finally {
      setProgress(null);
    }
  }

  return (
    <Layout page="prepare">
      <Page>
        <Title>Know their culture before you go</Title>
        <Lead>See what they wear, eat and celebrate. Then get a guide to their own town, with a greeting, a gift and something to talk about.</Lead>
        <Culture onHear={hear} />
        <h2 className="mt-12 text-3xl font-bold">Now their own town</h2>
        <Lead>An assistant searches the web for the place the family is from.</Lead>
        <Card className="mt-5">
          <CardContent>
            <form onSubmit={(event) => { event.preventDefault(); prepare(place.trim(), language); }}>
              <fieldset disabled={isBusy} className="grid gap-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Labelled label="Their town or state"><Input value={place} onChange={(event) => setPlace(event.target.value)} required minLength={2} maxLength={60} placeholder="Madurai" autoComplete="off" /></Labelled>
                  <Labelled label="They speak"><LanguageSelect value={language} onChange={setLanguage} /></Labelled>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Examples">
                  {EXAMPLES.map(([town, code, name]) => <Button key={town} type="button" variant="secondary" size="sm" onClick={() => { setPlace(town); setLanguage(code); prepare(town, code); }}>{town}, {name}</Button>)}
                </div>
                <Button size="lg">Prepare me</Button>
              </fieldset>
            </form>
          </CardContent>
        </Card>
        {isBusy && <Progress value={progress} className="mt-5" aria-label="Progress" />}
        <p role="status" className="mt-3 min-h-7 font-semibold">{status}</p>
        {result && <Guide {...result} onHear={hear} />}
        <Note className="mt-5">Only the place and language are sent. Every family is different, so ask the person you are meeting too.</Note>
      </Page>
    </Layout>
  );
}
mount(<Prepare />);
