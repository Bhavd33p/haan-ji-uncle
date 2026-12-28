import { useEffect, useRef, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, MicIcon, SmartphoneIcon, SquareIcon, Volume2Icon } from 'lucide-react';
import { cn } from 'cn';
import { languageName } from '@shared/languages.js';
import { TOPICS } from '@shared/topics.js';
import { Checks } from '@/components/checks';
import { Layout, mount } from '@/components/layout';
import { Helplines, Labelled, LanguageSelect, Lead, Note, Page, Problem, Title } from '@/components/parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { api, explain } from '@/lib/api';
import { EXAMPLE } from '@/lib/example-couple';
import { createHear } from '@/lib/hear';
import { createRecorder } from '@/lib/record';

const SPEAK_MS = 25_000;
const MAX_ANSWER = 400;
const NAMES = ['First person', 'Second person'];
const PASS = 'It is your turn. Answer eight questions alone, in your own language. You can skip any question.';
const VERDICTS = { agree: 'You both want the same', differ: 'Talk about this', undecided: 'Not decided yet', shared: 'What each of you wants the other to know', skipped: 'Not answered by both of you, so it is not shown' };
const BADGES = { agree: 'bg-leaf text-white', differ: 'bg-primary text-white', undecided: 'bg-marigold text-plum', shared: 'bg-plum text-white', skipped: 'bg-secondary text-plum' };
const ORDER = ['shared', 'differ', 'undecided', 'agree', 'skipped'];

// Every question and fixed line is written in English and shown in the reader's language.
const known = new Map();
async function inLanguage(text, language) {
  const byHand = language === 'hi-IN' && TOPICS.find((topic) => topic.ask === text)?.hi;
  if (byHand) return byHand;
  if (language === 'en-IN') return text;
  const key = `${language}:${text}`;
  if (!known.has(key)) known.set(key, api('/api/together/words', { json: { text, language } }).then((result) => result.text));
  return known.get(key).catch((error) => { known.delete(key); throw error; });
}
// Empty until it has been translated.
function useWords(text, language) {
  const [words, setWords] = useState({});
  useEffect(() => {
    let isCurrent = true;
    inLanguage(text, language).then((found) => { if (isCurrent) setWords({ for: text, found }); }).catch(() => {});
    return () => { isCurrent = false; };
  }, [text, language]);
  return words.for === text ? words.found : '';
}

function Begin({ onStart, onExample }) {
  const [people, setPeople] = useState([{ language: 'hi-IN', speaksAs: 'man' }, { language: 'ta-IN', speaksAs: 'woman' }]);
  const change = (index, part) => setPeople(people.map((one, i) => (i === index ? { ...one, ...part } : one)));
  return (
    <Page>
      <Title>Talk about the big things before you say yes</Title>
      <Lead>Eight questions, one phone. Each of you answers alone, in your own language. Then you both see where you agree and what to talk about.</Lead>
      <Card className="mt-7">
        <CardContent>
          <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); onStart(people.map((one) => ({ ...one, answers: {} }))); }}>
            {[['You speak', 'You are'], ['They speak', 'They are']].map(([speak, are], i) => (
              <div key={speak} className="grid gap-4 sm:grid-cols-2">
                <Labelled label={speak}><LanguageSelect value={people[i].language} onChange={(language) => change(i, { language })} /></Labelled>
                <Labelled label={are}><NativeSelect value={people[i].speaksAs} onChange={({ target }) => change(i, { speaksAs: target.value })}><NativeSelectOption value="man">a man</NativeSelectOption><NativeSelectOption value="woman">a woman</NativeSelectOption></NativeSelect></Labelled>
              </div>
            ))}
            <Button size="lg">Start with my answers</Button>
            <Button type="button" variant="outline" onClick={onExample}>See an example couple</Button>
          </form>
        </CardContent>
      </Card>
      <Note className="mt-5">Skip anything you like. Your answers go to Sarvam to be understood and translated. This app does not save them, and they disappear when you close the page.</Note>
    </Page>
  );
}

function Question({ index, step, person, hear, stop, onMove, error, setError }) {
  const { language, answers } = person;
  const topic = TOPICS[step];
  const [answer, setAnswer] = useState(answers[topic.id] ?? '');
  const [status, setStatus] = useState('');
  // idle, recording, or writing it down
  const [phase, setPhase] = useState('idle');
  const [recorder] = useState(createRecorder);
  const isShown = useRef(true);
  const words = useWords(topic.ask, language);
  useEffect(() => {
    isShown.current = true;
    return () => { isShown.current = false; recorder.drop(); };
  }, [recorder]);
  useEffect(() => { if (words && TOPICS[step + 1]) inLanguage(TOPICS[step + 1].ask, language).catch(() => {}); }, [words, step, language]);
  const isLast = step === TOPICS.length - 1;
  const isBusy = phase !== 'idle';
  const fail = (problem) => { setPhase('idle'); setStatus(''); setError(explain(problem)); };

  const speak = () => {
    stop();
    return recorder.toggle({
      limitMs: SPEAK_MS,
      onStart() { setPhase('recording'); setError(''); setStatus('Listening. Tap when you are done.'); },
      onStop: () => setPhase('writing'),
      async onDone(clip) {
        setStatus('Writing it down…');
        try {
          const { text } = await api(`/api/together/hear?language=${language}`, { method: 'POST', headers: { 'content-type': clip.type }, body: clip });
          if (!isShown.current) return;
          setAnswer((now) => [now.trim(), text].filter(Boolean).join(' ').slice(0, MAX_ANSWER));
          setStatus('Check that it is right, then go on.');
          setPhase('idle');
        } catch (problem) { if (isShown.current) fail(problem); }
      },
      onFail: fail,
    });
  };
  async function listen() {
    try {
      const text = await inLanguage(topic.ask, language);
      if (isShown.current) hear(text, language);
    } catch (problem) { if (isShown.current) fail(problem); }
  }
  function submit(event) {
    event.preventDefault();
    if (answer.trim()) onMove(answer.trim(), 1); else setError('Speak or type an answer, or tap Skip.');
  }
  return (
    <Page>
      <p className="font-semibold text-muted-foreground">{NAMES[index]}, {languageName(language)}. Question {step + 1} of {TOPICS.length}</p>
      <Progress value={(step / TOPICS.length) * 100} className="mt-2 mb-6" aria-label="Questions answered" />
      <FocusedTitle lang={words ? language : 'en'} className="text-3xl leading-snug sm:text-4xl">{words || topic.ask}</FocusedTitle>
      {words && language !== 'en-IN' && <Note className="mt-2">{topic.ask}</Note>}
      <form onSubmit={submit} className="mt-6 grid gap-5">
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant={phase === 'recording' ? 'destructive' : 'default'} disabled={phase === 'writing'} onClick={speak}>{phase === 'recording' ? <><SquareIcon />Done speaking</> : <><MicIcon />Speak your answer</>}</Button>
          <Button type="button" variant="outline" disabled={isBusy} onClick={listen}><Volume2Icon />Hear the question</Button>
        </div>
        <Labelled label="Your answer" hint="Check it, or type it"><Textarea rows={4} maxLength={MAX_ANSWER} lang={language} value={answer} onChange={({ target }) => setAnswer(target.value)} className="min-h-28 text-lg" /></Labelled>
        <p role="status" className="min-h-7 font-semibold">{status}</p>
        <Problem>{error}</Problem>
        <div className="flex flex-wrap gap-3">
          <Button disabled={isBusy}>{isLast ? 'Finish' : 'Next'}<ArrowRightIcon /></Button>
          <Button type="button" variant="outline" disabled={isBusy} onClick={() => onMove('', 1)}>Skip</Button>
          {step > 0 && <Button type="button" variant="ghost" disabled={isBusy} onClick={() => onMove(answer.trim(), -1)}><ArrowLeftIcon />Back</Button>}
        </div>
      </form>
    </Page>
  );
}

// A heading that takes the focus as its screen opens.
function FocusedTitle(props) {
  const [isOpen, setOpen] = useState(false);
  useEffect(() => setOpen(true), []);
  return <Title focusOn={isOpen} {...props} />;
}

function Pass({ language, onReady }) {
  const words = useWords(PASS, language);
  return (
    <Page className="text-center">
      <SmartphoneIcon className="mx-auto mb-4 size-14 text-primary" />
      <FocusedTitle>Now pass the phone</FocusedTitle>
      <Lead className="mx-auto">Your answers are hidden until they finish theirs.</Lead>
      <p lang={language} className="mx-auto mt-4 min-h-14 max-w-prose text-xl">{words}</p>
      <Button size="lg" className="mt-6" onClick={onReady}>I have the phone</Button>
    </Page>
  );
}

function Topic({ topic: { id, verdict, answers, talk }, people, hear }) {
  const { title } = TOPICS.find((topic) => topic.id === id);
  const lines = (talk ?? []).map((text, i) => ({ text, language: people[i].language })).filter(({ text }, i, all) => all.findIndex((other) => other.text === text) === i);
  return (
    <Card className="gap-4">
      <CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="font-title text-xl"><h2>{title}</h2></CardTitle><Badge className={cn('rounded-md text-sm whitespace-normal', BADGES[verdict])}>{VERDICTS[verdict]}</Badge></div></CardHeader>
      {(answers || lines.length > 0) && (
        <CardContent className="grid gap-4">
          {answers && (
            <div className="grid gap-3 sm:grid-cols-2">
              {answers.map(({ said, translated }, i) => (
                <div key={NAMES[i]} className="rounded-lg bg-secondary p-4">
                  <p className="text-[15px] font-semibold text-muted-foreground">{NAMES[i]}</p>
                  <p lang={people[i].language} className="mt-1">{said}</p>
                  {translated !== said && <p lang={people[1 - i].language} className="mt-2 border-t border-input pt-2">{translated}</p>}
                </div>
              ))}
            </div>
          )}
          {lines.length > 0 && (
            <div>
              <p className="font-semibold">Ask each other</p>
              {lines.map(({ text, language }) => <div key={language} className="mt-2 flex items-center justify-between gap-3"><p lang={language}>{text}</p><Button variant="outline" size="sm" aria-label={`Hear it in ${languageName(language)}`} onClick={() => hear(text, language)}><Volume2Icon />Hear it</Button></div>)}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function Result({ people, hear, error, setError, onRestart }) {
  const [topics, setTopics] = useState(null);
  const [tries, setTries] = useState(0);
  const [hasFailed, setFailed] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    setFailed(false);
    setError('');
    api('/api/together', { json: { first: people[0], second: people[1] }, timeoutMs: 45_000 })
      .then((result) => { if (isCurrent) setTopics(result.topics); })
      .catch((problem) => { if (isCurrent) { setFailed(true); setError(explain(problem)); } });
    return () => { isCurrent = false; };
  }, [people, tries, setError]);
  const count = (verdict) => topics.filter((topic) => topic.verdict === verdict).length;
  const open = topics ? count('differ') + count('undecided') : 0;
  let title = 'Comparing your answers…';
  if (topics) title = 'Where you stand';
  if (hasFailed) title = 'Your answers were not compared';
  return (
    <Page>
      <Title focusOn={title}>{title}</Title>
      {topics && <Lead>You want the same on {count('agree')} of {count('agree') + open} topics. {open === 0 ? 'Nothing else came up.' : `${open} to talk about, and now you know which.`}</Lead>}
      {!topics && !hasFailed && <Spinner className="mt-6 size-8 text-primary" />}
      <Problem>{error}</Problem>
      {hasFailed && <Button className="mt-5" onClick={() => setTries(tries + 1)}>Try again</Button>}
      {topics && <div className="mt-7 grid gap-4">{topics.toSorted((a, b) => ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict)).map((topic) => <Topic key={topic.id} topic={topic} people={people} hear={hear} />)}</div>}
      {topics && <Checks people={people} hear={hear} />}
      <Note className="mt-5">There is no score, because no app can tell you whom to marry.</Note>
      <Card className="mt-5 gap-2 border-marigold bg-marigold/20"><CardHeader><CardTitle className="font-title text-xl"><h2>Pushed to say yes, or asked for dowry?</h2></CardTitle></CardHeader><CardContent><p>You can say no. In India, call <Helplines />.</p></CardContent></Card>
      {(topics || hasFailed) && <Button variant="outline" className="mt-6" onClick={onRestart}>Start again</Button>}
    </Page>
  );
}

function Together() {
  const [screen, setScreen] = useState('begin');
  const [people, setPeople] = useState([]);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [{ hear, stop }] = useState(() => createHear((problem) => setError(explain(problem))));
  function go(next) { stop(); setError(''); setScreen(next); scrollTo(0, 0); }
  function begin(who) { setIndex(who); setStep(0); go('question'); }
  function move(answer, by) {
    setPeople(people.map((one, i) => (i === index ? { ...one, answers: { ...one.answers, [TOPICS[step].id]: answer } } : one)));
    if (step + by < TOPICS.length) { setStep(step + by); return go('question'); }
    return go(index === 0 ? 'pass' : 'result');
  }
  return (
    <Layout page="together">
      {screen === 'begin' && <Begin onStart={(couple) => { setPeople(couple); begin(0); }} onExample={() => { setPeople(EXAMPLE); go('result'); }} />}
      {screen === 'question' && <Question key={`${index}-${step}`} index={index} step={step} person={people[index]} hear={hear} stop={stop} onMove={move} error={error} setError={setError} />}
      {screen === 'pass' && <Pass language={people[1].language} onReady={() => begin(1)} />}
      {screen === 'result' && <Result people={people} hear={hear} error={error} setError={setError} onRestart={() => { setPeople([]); go('begin'); }} />}
    </Layout>
  );
}
mount(<Together />);
