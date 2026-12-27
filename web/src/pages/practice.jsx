import { useEffect, useRef, useState } from 'react';
import { DoorOpenIcon, LightbulbIcon, MicIcon, MicOffIcon, PhoneIcon, PhoneOffIcon, RotateCcwIcon, SquareIcon } from 'lucide-react';
import { cn } from 'cn';
import { Family } from '@/components/family';
import { Layout, mount } from '@/components/layout';
import { Labelled, LanguageSelect, Lead, Note, Page, Problem, Title } from '@/components/parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { PRACTICE } from '@shared/languages.js';
import { api, explain } from '@/lib/api';
import * as call from '@/lib/call';
import { record } from '@/lib/recorder';
import { useStore } from '@/lib/store';

const RAMBLE_MS = 18_000;
const UNHEARD = 'Nothing was heard. Speak a little louder.';
const PEOPLE = {
  father: { name: 'Sharma ji', role: 'The strict father', about: 'He is strict, he is funny, and he has already heard about you from the neighbours.', yes: 'Sharma ji offered you another samosa. That is a yes.' },
  mother: { name: 'Sunita ji', role: 'The sweet mother', about: 'She is warm, she keeps feeding you, and every sweet question is a test.', yes: 'Sunita ji is sending you home with laddoos. That is a yes.' },
  aunty: { name: 'Pinky aunty', role: 'The nosy relative', about: 'She asks what everyone else is only thinking, and she wants details.', yes: 'Pinky aunty is already phoning everyone. That is a yes.' },
};
const VERDICTS = {
  yes: (host) => host.yes,
  thinking: () => '“We will think and call.” You know what that means.',
  walkout: (host) => `${host.name} ended the meeting early.`,
};
const LABELS = { direct: 'answered the question', specific: 'gave something concrete', respectful: 'stayed respectful', humble: 'did not show off' };

const signed = (n) => (n > 0 ? `+${n}` : String(n));
function describe(marks) {
  if (!marks) return 'Not scored.';
  const missed = Object.keys(LABELS).filter((id) => marks[id] < 0.5).map((id) => LABELS[id]);
  return missed.length ? `Missing: ${missed.join(', ')}.` : 'All four boxes ticked.';
}
const send = (path, body = {}, type = 'application/json') => api(`/api/meetings${path}`, type === 'application/json'
  ? { json: body }
  : { method: 'POST', headers: { 'content-type': type }, body });

const voice = new Audio();
function play({ audio }) {
  if (!audio) return Promise.resolve();
  voice.src = `data:audio/mpeg;base64,${audio}`;
  return new Promise((resolve) => {
    voice.onended = voice.onerror = voice.onpause = resolve;
    voice.play().catch(resolve);
  });
}

// One recording at a time. `listen` gives null when nothing was said.
function useListener() {
  const current = useRef(null);
  const [isRecording, setRecording] = useState(false);
  return {
    isRecording,
    stop: () => current.current?.stop(),
    async listen(onRamble = () => {}) {
      voice.pause();
      current.current = await record({ rambleMs: RAMBLE_MS, onRamble });
      setRecording(true);
      try {
        const result = await current.current.done;
        return result.spoke ? result : null;
      } finally {
        current.current = null;
        setRecording(false);
      }
    },
  };
}

const Split = ({ person, mood, children }) => (
  <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-8 sm:py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10">
    <Family portrait person={person} mood={mood} className="mx-auto w-full max-md:max-w-60 md:sticky md:top-6" />
    <div>{children}</div>
  </div>
);

function Entry({ onStart }) {
  const [person, setPerson] = useState('father');
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('hi-IN');
  const [isOpening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [canCall, setCanCall] = useState(false);
  useEffect(() => { api('/api/call').then(({ ready }) => setCanCall(ready)).catch(() => {}); }, []);
  const host = PEOPLE[person];
  async function join(event) {
    event.preventDefault();
    setError('');
    setOpening(true);
    // Unlocks audio playback while we are inside a click.
    voice.play().catch(() => {});
    try {
      onStart({ ...await send('', { name, person, language }), person, language });
    } catch (problem) {
      setOpening(false);
      setError(explain(problem));
    }
  }
  return (
    <Split person={person}>
      <Title>Meet the family</Title>
      <Lead>Six questions, in any of {PRACTICE.length} languages. Ramble and you get cut off. Afterwards, see which answer hurt you and try it again.</Lead>
      <Card className="mt-6">
        <CardContent>
          <form onSubmit={join} className="grid gap-5">
            <div>
              <p id="face" className="mb-2 font-semibold">Who do you want to face?</p>
              <RadioGroup value={person} onValueChange={setPerson} aria-labelledby="face" className="gap-2.5 sm:grid-cols-3">
                {Object.entries(PEOPLE).map(([id, { name: who, role }]) => (
                  <label key={id} className="flex cursor-pointer items-start gap-2.5 rounded-lg border-2 p-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-secondary">
                    <RadioGroupItem value={id} className="mt-1" /><span className="leading-tight"><b className="block font-title text-lg">{who}</b><span className="text-[15px] text-muted-foreground">{role}</span></span>
                  </label>
                ))}
              </RadioGroup>
              <p aria-live="polite" className="mt-3">{host.about}</p>
            </div>
            <Labelled label="They speak" hint="You see what they mean in English. Answer in any language."><LanguageSelect only={PRACTICE} value={language} onChange={setLanguage} /></Labelled>
            <Labelled label="Your name"><Input value={name} onChange={({ target }) => setName(target.value)} maxLength={40} autoComplete="given-name" required /></Labelled>
            <Button size="lg" disabled={isOpening}><DoorOpenIcon />{isOpening ? `${host.name} is coming to the door…` : 'Ring the doorbell'}</Button>
          </form>
          <Problem>{error}</Problem>
        </CardContent>
      </Card>
      {canCall && (
        <Card className="mt-5 bg-secondary">
          <CardHeader><CardTitle className="font-title text-xl"><h2>Or call Sharma ji</h2></CardTitle><CardDescription className="text-base">Talk to him freely for up to five minutes, in any of 11 languages. He follows up on what you say and tells you how you did.</CardDescription></CardHeader>
          <CardContent><Button variant="outline" onClick={call.start}><PhoneIcon />Call him</Button></CardContent>
        </Card>
      )}
    </Split>
  );
}

function Room({ meeting, onEnd }) {
  const host = PEOPLE[meeting.person];
  const [mood, setMood] = useState(meeting.mood);
  const [said, setSaid] = useState(meeting.opening);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const turns = useRef([]);
  const { isRecording, listen, stop } = useListener();

  async function attempt(work) {
    if (isBusy) return;
    setError('');
    setBusy(true);
    try { await work(); } catch (problem) { setStatus(''); setError(explain(problem)); } finally { setBusy(false); }
  }
  async function submit(body, type, interrupted = false) {
    setStatus(`${host.name} is thinking about that…`);
    const result = await send(`/${meeting.id}/answer${interrupted ? '?interrupted' : ''}`, body, type);
    turns.current.push(result.turn);
    setMood(result.mood);
    setSaid(result);
    setStatus(result.turn.marks ? `That answer: ${signed(result.turn.change)}` : 'That answer could not be scored.');
    // Not awaited, so the guest can answer over them.
    play(result);
    if (result.verdict) onEnd({ ...result, turns: turns.current });
  }
  const speak = () => (isRecording ? stop() : attempt(async () => {
    let cutOff = Promise.resolve();
    setStatus('Listening. Pause when you are done.');
    const answer = await listen(() => {
      setSaid(meeting.interruption);
      cutOff = play(meeting.interruption);
    });
    if (!answer) throw new Error(UNHEARD);
    await cutOff;
    await submit(answer.clip, answer.clip.type || 'audio/webm', answer.interrupted);
  }));

  return (
    <Split person={meeting.person} mood={mood}>
      <Card>
        <CardContent className="grid gap-5">
          <div><p className="mb-1.5 font-semibold">{host.name}’s mood: {mood} out of 100</p><Progress value={mood} className="h-3" aria-label="Mood" /></div>
          <div aria-live="polite" className="rounded-lg bg-marigold/30 p-4">
            <p lang={meeting.language} className="text-2xl leading-snug font-semibold">{said.line}</p>
            {said.means && <p lang="en" className="mt-2">{said.means}</p>}
          </div>
          <p role="status" className="min-h-7 font-semibold">{status}</p>
          <Button size="lg" variant={isRecording ? 'destructive' : 'default'} disabled={isBusy && !isRecording} onClick={speak}>{isRecording ? <><SquareIcon />I have finished</> : <><MicIcon />Answer</>}</Button>
          <form className="flex items-end gap-2.5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) attempt(async () => { await submit({ text }); setText(''); }); }}>
            <Labelled label="No microphone? Type it"><Input value={text} onChange={({ target }) => setText(target.value)} maxLength={1500} autoComplete="off" /></Labelled>
            <Button variant="outline" disabled={isBusy}>Send</Button>
          </form>
          <Problem>{error}</Problem>
        </CardContent>
      </Card>
    </Split>
  );
}

// What only the guest knows is in [square brackets].
const slots = (line) => line.split(/\[([^\]]+)\]/).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-marigold px-1.5 text-plum">{part}</mark> : part));
function Advice({ why, try_saying: line, means, language }) {
  return (
    <div className="rounded-lg bg-secondary p-4">
      <p>{why}</p>
      <p className="mt-3 font-semibold">You could say</p>
      <p lang={language} className="text-lg leading-relaxed">{slots(line)}</p>
      {language !== 'en-IN' && <p className="mt-2 leading-relaxed">In English: {slots(means)}</p>}
      {line.includes('[') && <Note className="mt-2">Put your own details in the yellow parts, and keep them true.</Note>}
    </div>
  );
}

function Turn({ turn, index, isWorst, meeting, isBusy, setBusy }) {
  const [result, setResult] = useState('');
  const [advice, setAdvice] = useState('');
  const [coaching, setCoaching] = useState(null);
  const { isRecording, listen, stop } = useListener();
  async function attempt(work, show) {
    if (isBusy) return;
    setBusy(true);
    try { await work(); } catch (problem) { show(explain(problem)); } finally { setBusy(false); }
  }
  const retry = () => (isRecording ? stop() : attempt(async () => {
    setResult('Listening. Pause when you are done.');
    const answer = await listen();
    if (!answer) throw new Error(UNHEARD);
    setResult('Scoring…');
    const scored = await send(`/${meeting.id}/retry/${index}`, answer.clip, answer.clip.type || 'audio/webm');
    setResult(`Before ${signed(scored.before)}, now ${signed(scored.change)}. ${describe(scored.marks)}`);
  }, setResult));
  const coach = () => attempt(async () => {
    setAdvice('Thinking…');
    const found = await send(`/${meeting.id}/coach/${index}`);
    setAdvice('');
    setCoaching(found);
  }, setAdvice);
  return (
    <li>
      <Card className={cn('gap-3', isWorst && 'border-2 border-destructive')}>
        <CardHeader>
          <div className="flex items-start justify-between gap-4"><CardTitle lang={meeting.language} className="text-lg leading-snug">{turn.question}</CardTitle><Badge variant={turn.change < 0 ? 'destructive' : 'secondary'} className="text-base">{turn.marks ? signed(turn.change) : '–'}</Badge></div>
          {meeting.language !== 'en-IN' && <Note>{turn.means}</Note>}
          {isWorst && <p className="font-semibold text-destructive">This one hurt you</p>}
        </CardHeader>
        <CardContent className="grid gap-3">
          <p>You said: {turn.heard}</p>
          <Note>{turn.interrupted && 'You were cut off for talking too long. '}{describe(turn.marks)}</Note>
          <div className="flex flex-wrap gap-2.5">
            <Button size="sm" variant={isRecording ? 'destructive' : 'default'} disabled={isBusy && !isRecording} onClick={retry}>{isRecording ? <><SquareIcon />I have finished</> : <><MicIcon />Try this answer again</>}</Button>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={coach}><LightbulbIcon />What should I have said?</Button>
          </div>
          <div aria-live="polite" className="font-semibold">{result && <p>{result}</p>}{advice && <p>{advice}</p>}</div>
          {coaching && <Advice {...coaching} language={meeting.language} />}
        </CardContent>
      </Card>
    </li>
  );
}

function Replay({ meeting, result, onAgain }) {
  const [isBusy, setBusy] = useState(false);
  return (
    <Page>
      <Title>{VERDICTS[result.verdict](PEOPLE[meeting.person])}</Title>
      <ol className="mt-7 grid gap-4">{result.turns.map((turn, index) => <Turn key={index} turn={turn} index={index} isWorst={index === result.weakest && turn.change < 0} meeting={meeting} isBusy={isBusy} setBusy={setBusy} />)}</ol>
      <Button size="lg" className="mt-6" onClick={onAgain}><RotateCcwIcon />Meet the family again</Button>
    </Page>
  );
}

function Call({ state }) {
  const { status, time, problem, mood, lines, isLive, isMuted } = state;
  const list = useRef(null);
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight; }, [lines]);
  return (
    <Split mood={mood}>
      <Card>
        <CardContent className="grid gap-4">
          <div aria-live="polite"><Title className="text-3xl sm:text-4xl">{status}</Title></div>
          <Note>{time}</Note>
          <ol ref={list} tabIndex={0} aria-label="Conversation" className="flex h-72 flex-col gap-2 overflow-y-auto rounded-lg border p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {lines.map(({ isGuest, text }, i) => <li key={i} className={cn('max-w-[85%] rounded-lg px-3 py-2', isGuest ? 'self-end bg-primary text-white' : 'self-start bg-secondary')}>{text}</li>)}
          </ol>
          <div className="flex flex-wrap gap-3">
            {isLive ? (
              <><Button variant="outline" aria-pressed={isMuted} onClick={call.toggleMute}>{isMuted ? <><MicIcon />Unmute</> : <><MicOffIcon />Mute</>}</Button><Button variant="destructive" onClick={call.hangUp}><PhoneOffIcon />Hang up</Button></>
            ) : (
              <><Button onClick={call.start}><PhoneIcon />Call again</Button><Button variant="outline" onClick={call.close}>Back</Button></>
            )}
          </div>
          <Problem>{problem}</Problem>
        </CardContent>
      </Card>
    </Split>
  );
}

function Practice() {
  const [meeting, setMeeting] = useState(null);
  const [result, setResult] = useState(null);
  const phone = useStore(call.store);
  const begin = (next) => { setMeeting(next); play(next.opening); scrollTo(0, 0); };
  const finish = (ending) => { setResult(ending); scrollTo(0, 0); };
  let screen = <Entry onStart={begin} />;
  if (phone.isOpen) screen = <Call state={phone} />;
  else if (result) screen = <Replay meeting={meeting} result={result} onAgain={() => { setMeeting(null); setResult(null); scrollTo(0, 0); }} />;
  else if (meeting) screen = <Room meeting={meeting} onEnd={finish} />;
  return <Layout page="practice">{screen}</Layout>;
}
mount(<Practice />);
