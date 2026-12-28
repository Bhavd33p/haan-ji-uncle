import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon, EarIcon, FileUpIcon, FlagIcon, MicIcon, PauseIcon, PlayIcon, RotateCcwIcon, SquareIcon } from 'lucide-react';
import { cn } from 'cn';
import { languageName, PRACTICE } from '@shared/languages.js';
import { Family, Guest } from '@/components/family';
import { Layout, mount } from '@/components/layout';
import { Labelled, LanguageSelect, Lead, Note, Page, Problem, Title } from '@/components/parts';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { api, explain } from '@/lib/api';
import { DECK } from '@/lib/ask-them';
import { readDetails } from '@/lib/details';
import * as earpiece from '@/lib/earpiece';
import { COMMON, EMPTY, OTHER_LIMIT, forget, load, ready } from '@/lib/facts';
import { createRecorder } from '@/lib/record';
import { useStore } from '@/lib/store';

const TELL_MS = 28_000;
const MAIN = [
  ['work', 'Work', 'Software engineer at a school startup, 3 years'],
  ['income', 'Income', 'About 80,000 rupees a month'],
  ['home', 'Home and city', 'Rented flat in Bengaluru, our own house in Jaipur'],
  ['family', 'Family', 'Parents, both teachers, and one younger sister'],
  ['plans', 'Plans after marriage', 'Stay in Bengaluru, both of us working'],
  ['habits', 'Food, habits and hobbies', 'Vegetarian, do not smoke or drink, love cricket'],
];
const TESTS = [['hi', 'बेटा जी, कितना कमाते हो?'], ['ta', 'வீடு சொந்த வீடா, வாடகை வீடா?'], ['bn', 'বাড়িতে কে কে আছেন?'], ['en', 'Which car do you have?']];
const STEPS = ['They ask', 'Earphones whisper', 'You answer'];
const WISHES = [['yes', 'Meet again'], ['time', 'I need time'], ['no', 'Not for me'], ['ask', 'Please tell us either way']];

function InYourEar({ hears, speed, follow, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Labelled label="In my earphones"><NativeSelect value={hears} onChange={({ target }) => onChange('hears', target.value)}><NativeSelectOption value="both">What it means, then what to say</NativeSelectOption><NativeSelectOption value="theirs">Only what to say, in their language</NativeSelectOption><NativeSelectOption value="own">Only what it means, in my language</NativeSelectOption></NativeSelect></Labelled>
      <Labelled label="When they are not asking you" hint="Your microphone rests while it plays in your ear"><NativeSelect value={follow} onChange={({ target }) => onChange('follow', target.value)}><NativeSelectOption value="screen">Show me what they said</NativeSelectOption><NativeSelectOption value="ear">Whisper what they said, too</NativeSelectOption><NativeSelectOption value="off">Stay quiet</NativeSelectOption></NativeSelect></Labelled>
      <Labelled label="Speaking speed"><NativeSelect value={speed} onChange={({ target }) => onChange('speed', target.value)}><NativeSelectOption value="slower">Very slow, to repeat each word</NativeSelectOption><NativeSelectOption value="slow">Slow</NativeSelectOption><NativeSelectOption value="normal">Normal</NativeSelectOption></NativeSelect></Labelled>
    </div>
  );
}

/* Before the meeting */
function Setup() {
  const [facts, setFacts] = useState(load);
  const [note, setNote] = useState('A biodata or recording goes to Sarvam to be read. This app does not save it.');
  const [error, setError] = useState('');
  const [isRecording, setRecording] = useState(false);
  const [recorder] = useState(createRecorder);
  const work = useRef(null);
  const watch = useRef(null);
  useEffect(() => { if (location.hash === '#watch') watch.current.focus(); return recorder.drop; }, [recorder]);
  const field = (name) => ({ name, value: facts[name], onChange: ({ target }) => setFacts((now) => ({ ...now, [name]: target.value })) });
  const covered = ready(facts);
  const total = Object.keys(COMMON).length;

  async function read(blob) {
    setNote('Reading…');
    try {
      const { fresh, message } = await readDetails(blob, facts);
      // Anything typed while it was being read is kept.
      setFacts((now) => ({ ...now, ...Object.fromEntries(Object.entries(fresh).filter(([name]) => !now[name].trim())) }));
      setNote(message);
    } catch (problem) {
      setNote(`Could not read that. ${explain(problem)}`);
    }
  }
  const tell = () => recorder.toggle({
    limitMs: TELL_MS,
    onStart() { setRecording(true); setNote('Say your name, work, income, home and family. You have 28 seconds.'); },
    onStop: () => setRecording(false),
    onDone: read,
    onFail: (problem) => setNote(explain(problem)),
  });
  function submit(event) {
    event.preventDefault();
    if (!covered.length) {
      setError('Write at least one detail first, or try it with sample details.');
      work.current.focus();
      return;
    }
    earpiece.start(facts);
  }

  return (
    <Page className="max-w-4xl">
      <Title>Tell it about yourself</Title>
      <Lead>It can only answer from what you write here, so keep it true.</Lead>
      <Card className="mt-7 border-marigold bg-marigold/20 py-5">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="font-title text-xl font-bold">See it work first</p><p>Three people, five languages, real answers. No microphone needed.</p></div>
          <Button ref={watch} onClick={earpiece.watch}><PlayIcon />Watch a live meeting</Button>
        </CardContent>
      </Card>
      <form onSubmit={submit}>
        <Card className="mt-5">
          <CardHeader>
            <CardTitle className="font-title text-xl"><h2>Your details</h2></CardTitle>
            <CardDescription role="status" className="text-[15px]">{note}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="flex flex-wrap gap-2.5">
              <Button asChild variant="outline" className="relative focus-within:ring-[3px] focus-within:ring-ring/50">
                <label><FileUpIcon />Upload a biodata<input type="file" accept="application/pdf,image/jpeg,image/png" className="absolute inset-0 cursor-pointer opacity-0"
                  onChange={({ target }) => { const [file] = target.files; if (file) read(file); target.value = ''; }} /></label>
              </Button>
              <Button type="button" variant={isRecording ? 'destructive' : 'outline'} onClick={tell}>{isRecording ? <><SquareIcon />Stop and fill</> : <><MicIcon />Say it aloud</>}</Button>
              <Button type="button" variant="link" onClick={earpiece.trySample}>Try it with sample details</Button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {MAIN.map(([name, label, placeholder]) => <Labelled key={name} label={label}><Textarea ref={name === 'work' ? work : undefined} rows={2} maxLength={300} placeholder={placeholder} {...field(name)} /></Labelled>)}
              <Labelled className="sm:col-span-2" label="Personal questions" hint="Only what you are happy to say aloud: cooking, children, health, the past"><Textarea rows={2} maxLength={300} placeholder="Can cook simple food, want children in a few years" {...field('personal')} /></Labelled>
            </div>
            <Accordion type="single" collapsible className="border-y">
              <AccordionItem value="more">
                <AccordionTrigger className="text-base">Name, phone and anything else</AccordionTrigger>
                <AccordionContent className="grid gap-5 px-1 text-base sm:grid-cols-2">
                  <Labelled label="Name"><Input maxLength={60} autoComplete="name" {...field('name')} /></Labelled>
                  <Labelled label="Phone number" hint="Read out only if they ask for it"><Input type="tel" maxLength={20} autoComplete="tel" {...field('phone')} /></Labelled>
                  <Labelled className="sm:col-span-2" label="Anything else" hint="Age, height, education"><Textarea rows={2} maxLength={OTHER_LIMIT} {...field('other')} /></Labelled>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
            <div className="grid gap-4 sm:grid-cols-3">
              <Labelled label="I speak as"><NativeSelect {...field('speaksAs')}><NativeSelectOption value="man">a man (करता हूँ)</NativeSelectOption><NativeSelectOption value="woman">a woman (करती हूँ)</NativeSelectOption></NativeSelect></Labelled>
              <Labelled label="I understand"><LanguageSelect only={PRACTICE} value={facts.understands} onChange={(understands) => setFacts((now) => ({ ...now, understands }))} /></Labelled>
              <Labelled label="They mostly speak"><LanguageSelect any="Any language" value={facts.theySpeak} onChange={(theySpeak) => setFacts((now) => ({ ...now, theySpeak }))} /></Labelled>
            </div>
            <InYourEar hears={facts.hears} speed={facts.speed} follow={facts.follow} onChange={(name, value) => setFacts((now) => ({ ...now, [name]: value }))} />
          </CardContent>
        </Card>
        <Card className="mt-5 gap-3 bg-secondary">
          <CardHeader><CardTitle className="font-title text-xl"><h2>What they usually ask</h2></CardTitle></CardHeader>
          <CardContent>
            <ul className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2">
              {Object.entries(COMMON).map(([name, question]) => {
                const isReady = covered.includes(name);
                return <li key={name} className={cn('flex items-center gap-2.5', isReady && 'font-semibold')}><span className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2 border-input bg-white', isReady && 'border-leaf bg-leaf text-white')}>{isReady && <CheckIcon className="size-3.5" />}</span>{question}<span className="sr-only">{isReady ? ', ready' : ', not covered yet'}</span></li>;
              })}
            </ul>
          </CardContent>
        </Card>
        <Problem>{error}</Problem>
        <div className="sticky bottom-0 z-10 mt-4 grid items-center gap-x-6 gap-y-2 border-t bg-background py-3 sm:grid-cols-[1fr_auto]">
          <p role="status" className="font-title text-lg font-bold">{covered.length ? `Ready for ${covered.length} of ${total} common questions` : 'Write a few details to begin'}</p>
          <Button size="lg"><EarIcon />Put earphones in and start</Button>
        </div>
      </form>
      <Note>Your details stay in this browser and go to Sarvam with each question. <Button variant="link" className="h-auto p-0 text-[15px]" onClick={() => { forget(); setFacts({ ...EMPTY }); setNote('Your details were deleted from this browser.'); scrollTo(0, 0); }}>Delete my details</Button></Note>
    </Page>
  );
}

/* During the meeting */
function Level() {
  const bar = useRef(null);
  // Changes many times a second, so it skips React.
  useEffect(() => { earpiece.showLevel((level) => { if (bar.current) bar.current.style.width = `${level}%`; }); return () => earpiece.showLevel(() => {}); }, []);
  return <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-plum/15"><div ref={bar} className="h-full w-0 bg-primary" /></div>;
}

function Steps({ step, language }) {
  const where = language ? `in ${languageName(language)}` : '';
  return (
    <ol aria-hidden="true" className="grid grid-cols-3 gap-1.5 pt-3 sm:gap-2.5">
      {STEPS.map((label, i) => (
        <li key={label} className={cn('flex items-center gap-3 rounded-lg bg-card p-2 text-muted-foreground transition-colors max-sm:justify-center max-sm:text-center sm:min-h-17 sm:px-3.5', i === step && (i === 1 ? 'bg-primary text-white' : 'bg-marigold text-plum'))}>
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-plum font-title text-lg font-extrabold text-white max-sm:hidden', i < step && 'bg-leaf', i === step && i === 1 && 'bg-white text-primary')}>{i < step ? <CheckIcon className="size-5" /> : i + 1}</span>
          <span className="leading-tight"><b className="font-title text-[15px] sm:text-lg">{label}</b>{where && i !== 1 && <span className="block text-sm sm:text-base">{where}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

function Choices({ choices }) {
  if (choices.isLoading) return <p className="flex items-center gap-2 text-muted-foreground"><Spinner />Finding the best reply…</p>;
  return (
    <div className="grid gap-2.5">
      <Note>{choices.isRude ? 'You do not have to answer that. Tap a reply, or say its number.' : 'Not true? Tap another reply, or say its number.'}</Note>
      {choices.options.map((option, i) => (
        <button key={option.say} type="button" onClick={() => earpiece.pick(i)} className="flex items-center gap-4 rounded-lg bg-white px-4 py-3 text-left text-plum transition-colors outline-none hover:bg-marigold focus-visible:ring-[3px] focus-visible:ring-ring">
          <b className="font-title text-2xl font-extrabold">{i + 1}</b>
          <span><span className="block text-lg leading-snug font-medium">{option.means}</span>{option.means !== option.say && <span lang={choices.language} className="block text-[15px] font-semibold text-primary">{option.say}</span>}</span>
        </button>
      ))}
    </div>
  );
}

function OneLine({ label, placeholder, maxLength, action, onSend }) {
  const [text, setText] = useState('');
  return (
    <form className="flex items-end gap-2.5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) { onSend(text.trim()); setText(''); } }}>
      <Labelled label={label}><Input value={text} onChange={({ target }) => setText(target.value)} maxLength={maxLength} placeholder={placeholder} autoComplete="off" /></Labelled>
      <Button variant="secondary">{action}</Button>
    </form>
  );
}

function Talk({ talk }) {
  return (
    <ol className="grid gap-3">
      {talk.map(({ id, heard, language, said, isQuestion }) => (
        <li key={id} className="border-l-4 border-marigold pl-3">
          <span className="block text-sm text-muted-foreground">{isQuestion ? 'They asked you' : 'They said'}{language && ` in ${languageName(language)}`}</span>
          <span className="block font-medium">{said || heard}</span>
          {said && <span lang={language || undefined} className="block text-[15px] text-muted-foreground">{heard}</span>}
        </li>
      ))}
    </ol>
  );
}

function More({ isSpeaking, mics, mic, hears, speed, follow, talk }) {
  const [asked, setAsked] = useState([]);
  const heading = 'text-lg font-semibold';
  return (
    <Accordion type="multiple" className="mt-4 border-t">
      {talk.length > 0 && (
        <AccordionItem value="talk">
          <AccordionTrigger className={heading}>The conversation so far</AccordionTrigger>
          <AccordionContent className="px-1 text-base"><Talk talk={talk.toReversed()} /></AccordionContent>
        </AccordionItem>
      )}
      <AccordionItem value="test">
        <AccordionTrigger className={heading}>Nobody to ask you? Test it here</AccordionTrigger>
        <AccordionContent className="grid gap-4 px-1 text-base">
          <div className="flex flex-wrap gap-2">{TESTS.map(([lang, line]) => <Button key={line} variant="secondary" size="sm" lang={lang} className="font-sans text-base font-medium" onClick={() => earpiece.askTyped(line)}>{line}</Button>)}</div>
          <OneLine label="Type any question" maxLength={800} action="Ask" onSend={earpiece.askTyped} />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="say">
        <AccordionTrigger className={heading}>Say anything in their language</AccordionTrigger>
        <AccordionContent className="grid gap-4 px-1 text-base">
          <Note>Speak or type in your own language. You hear it in theirs, then say it.</Note>
          <Button className="justify-self-start" onClick={earpiece.sayAloud}>{isSpeaking ? <><SquareIcon />Done</> : <><MicIcon />Speak</>}</Button>
          <OneLine label="Or type it" maxLength={300} placeholder="Your home is lovely" action="Translate" onSend={earpiece.sayTyped} />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="ask">
        <AccordionTrigger className={heading}>Questions you can ask them</AccordionTrigger>
        <AccordionContent className="grid gap-4 px-1 text-base">
          <Note>Tap one to hear it in their language.</Note>
          {Object.entries(DECK).map(([title, questions]) => (
            <div key={title}>
              <h3 className="text-lg font-bold">{title}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {questions.map((line) => <Button key={line} variant="secondary" size="sm" className="h-auto min-h-10 text-left font-sans text-base font-medium whitespace-normal" onClick={() => { setAsked([...asked, line]); earpiece.askThem(line); }}>{line}{asked.includes(line) && <CheckIcon aria-label="Asked" />}</Button>)}
              </div>
            </div>
          ))}
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="setup">
        <AccordionTrigger className={heading}>Voice, microphone and details</AccordionTrigger>
        <AccordionContent className="grid gap-4 px-1 text-base">
          <InYourEar hears={hears} speed={speed} follow={follow} onChange={earpiece.adjust} />
          {mics.length > 0 && <Labelled label="Microphone" hint="Pick the phone or laptop’s own, not the earphones"><NativeSelect value={mic} onChange={({ target }) => earpiece.listen(target.value)}>{!mics.some(({ id }) => id === mic) && <NativeSelectOption value={mic}>Default microphone</NativeSelectOption>}{mics.map(({ id, label }) => <NativeSelectOption key={id} value={id}>{label}</NativeSelectOption>)}</NativeSelect></Labelled>}
          <Button variant="secondary" className="justify-self-start" onClick={() => earpiece.leave('setup')}>Change my details</Button>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function Live({ state }) {
  const { status, step, language, heard, heardIn, asked, kind, line, lineIn, sayAs, means, choices, mood, error, isListening, isWatching, isSample, talk } = state;
  // In the sample meeting, the last remark makes way for the next line.
  const latest = isWatching && talk.at(-1)?.heard !== heard ? null : talk.at(-1);
  const isOn = isListening || isWatching;
  return (
    <div data-step={step}>
      <div className="bg-marigold px-4 pt-1.5 pb-4 text-plum sm:pb-6">
        <div className="mx-auto max-w-3xl">
          <p aria-live="polite" className="min-h-7 font-title text-xl font-bold">{status}</p>
          <Level />
          <div className="mt-3 rounded-lg bg-white px-4 py-3 text-lg shadow-sm sm:text-xl" lang={heardIn || undefined}>
            {heard || 'Put the phone or laptop on the table, facing them. When someone asks you something, the answer plays in your earphones.'}
            {asked && <span lang={undefined} className="block text-base text-muted-foreground [--muted-foreground:#6d3f55]">{asked}</span>}
          </div>
          <div aria-live="polite">{latest && !latest.isQuestion && <p className="mt-2 rounded-lg bg-white/60 px-4 py-2 text-lg"><span className="block text-sm">They said, no answer needed</span><b>{latest.said}</b></p>}</div>
        </div>
      </div>
      <Family mood={mood} />
      <div className="mx-auto max-w-3xl px-4 pb-14">
        <Steps step={step} language={language} />
        <div aria-live="polite" className="min-h-40 py-4 sm:min-h-48">
          {kind && <p className="font-semibold text-marigold">{kind}</p>}
          {line && <p lang={lineIn || undefined} className="text-2xl leading-snug font-bold break-words sm:text-4xl sm:leading-tight">{line}</p>}
          {sayAs && <p className="mt-2 text-lg sm:text-xl">{sayAs}</p>}
          {means && <p className="mt-1 text-muted-foreground sm:text-lg">It means: {means}</p>}
          {choices && <div className="mt-4"><Choices choices={choices} /></div>}
        </div>
        <Problem className="mb-3">{error}</Problem>
        <div className="sticky bottom-0 z-10 flex gap-2 bg-background py-2.5 sm:gap-3 [&_svg]:max-sm:hidden [&>button]:max-sm:flex-auto [&>button]:max-sm:px-2">
          <Button disabled={!state.canRepeat} onClick={earpiece.repeat}><RotateCcwIcon />Say it again</Button>
          <Button variant="outline" onClick={() => (isOn ? earpiece.pause() : earpiece.listen())}>{isOn ? <><PauseIcon />{isWatching ? 'Stop' : 'Pause'}</> : <><MicIcon />Start listening</>}</Button>
          <Button variant="outline" onClick={() => earpiece.leave('after')}><FlagIcon />Finish</Button>
        </div>
        {isSample && <Note className="mt-2">Using sample details: Rohan, a software engineer in Bengaluru.</Note>}
        <More isSpeaking={state.isSpeaking} mics={state.mics} mic={state.mic} hears={state.hears} speed={state.speed} follow={state.follow} talk={talk} />
      </div>
      <Guest speaksAs={state.speaksAs} className="fixed right-[max(16px,calc(50vw-890px))] bottom-0 hidden w-[min(24vw,430px)] max-w-[calc(50vw-400px)] min-[1240px]:block" />
    </div>
  );
}

/* After the meeting */
function Message({ details, first }) {
  const [language, setLanguage] = useState(first);
  const [reply, setReply] = useState(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  async function write(wish) {
    latest.current += 1;
    const turn = latest.current;
    setError('');
    setReply({ isWriting: true });
    try {
      const { understands, speaksAs } = details;
      const written = await api('/api/message', { json: { wish, language, understands, speaksAs } });
      if (turn === latest.current) setReply(written);
    } catch (problem) {
      if (turn !== latest.current) return;
      setReply(null);
      setError(explain(problem));
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(reply.text);
      setReply({ ...reply, isCopied: true });
    } catch { setError('It could not be copied. Select the text and copy it yourself.'); }
  }
  return (
    <Card className="mt-6">
      <CardHeader><CardTitle className="font-title text-xl"><h2>Send them a message</h2></CardTitle><CardDescription className="text-base">Say it kindly, so nobody is left waiting. You read it and send it yourself.</CardDescription></CardHeader>
      <CardContent className="grid gap-4">
        <Labelled label="Written in"><LanguageSelect value={language} onChange={setLanguage} /></Labelled>
        <div className="flex flex-wrap gap-2">{WISHES.map(([wish, label]) => <Button key={wish} variant="secondary" size="sm" onClick={() => write(wish)}>{label}</Button>)}</div>
        <div aria-live="polite">
          {reply?.isWriting && <p className="flex items-center gap-2"><Spinner />Writing…</p>}
          {reply?.text && <div className="rounded-lg bg-secondary p-4"><p lang={reply.language} className="text-lg whitespace-pre-line">{reply.text}</p>{reply.means && <Note className="mt-2">It means: {reply.means}</Note>}</div>}
        </div>
        {reply?.text && <Button className="justify-self-start" onClick={copy}>{reply.isCopied ? <><CheckIcon />Copied</> : <><CopyIcon />Copy the message</>}</Button>}
        <Problem>{error}</Problem>
      </CardContent>
    </Card>
  );
}

function After({ talk }) {
  const [{ turns, details }] = useState(earpiece.meeting);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!turns.length) return undefined;
    let isCurrent = true;
    setError('');
    api('/api/debrief', { json: { turns, understands: details.understands } })
      .then((found) => { if (isCurrent) setResult(found); })
      .catch((problem) => { if (isCurrent) setError(explain(problem)); });
    return () => { isCurrent = false; };
  }, [turns, details, tries]);
  const count = `${turns.length} ${turns.length === 1 ? 'question was' : 'questions were'} asked.`;
  const summary = turns.length === 0 ? 'Nobody asked anything this time.' : result?.summary ?? (error ? count : 'Looking back…');
  // An uncovered question is shown in the reader's language, not as it was heard.
  const inTheirWords = (heard) => turns.find((past) => past.heard === heard && past.kind === 'question')?.line || heard;
  const lists = result ? [['Not in your details yet', result.alone.map(inTheirWords)], ['They may ask next', result.prepare], ['You could ask them', result.askThem]].filter(([, items]) => items.length) : [];
  return (
    <Page>
      <Title>How it went</Title>
      <div aria-live="polite"><Lead>{summary}</Lead></div>
      <div className="mt-6 grid gap-4">
        {lists.map(([title, items]) => <Card key={title} className="gap-3"><CardHeader><CardTitle className="font-title text-xl"><h2>{title}</h2></CardTitle></CardHeader><CardContent><ul className="list-disc space-y-1.5 pl-5">{items.map((item, i) => <li key={i}>{item}</li>)}</ul></CardContent></Card>)}
      </div>
      {talk.length > 0 && <Card className="mt-4 gap-3"><CardHeader><CardTitle className="font-title text-xl"><h2>What was said</h2></CardTitle><CardDescription className="text-base">It disappears when you start again or close this page.</CardDescription></CardHeader><CardContent><Talk talk={talk} /></CardContent></Card>}
      <Problem>{error}</Problem>
      <Message details={details} first={turns.findLast((past) => past.language)?.language ?? (details.theySpeak || details.understands)} />
      <div className="mt-6 flex flex-wrap gap-3">
        {error && <Button onClick={() => setTries(tries + 1)}>Try again</Button>}
        <Button variant="outline" onClick={() => earpiece.leave('setup')}>Back to my details</Button>
      </div>
    </Page>
  );
}

function Earpiece() {
  const state = useStore(earpiece.store);
  useEffect(earpiece.attend, []);
  const { screen } = state;
  return <Layout page="earpiece" stage={screen === 'live'}>{screen === 'setup' && <Setup />}{screen === 'live' && <Live state={state} />}{screen === 'after' && <After talk={state.talk} />}</Layout>;
}
mount(<Earpiece />);
