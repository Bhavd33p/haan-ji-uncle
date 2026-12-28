import { useState } from 'react';
import { ArrowRightIcon, BookOpenIcon, EarIcon, HeartHandshakeIcon, HistoryIcon, MapPinIcon, MicIcon, UsersIcon } from 'lucide-react';
import { cn } from 'cn';
import { Family } from '@/components/family';
import { Layout, mount } from '@/components/layout';
import { Helplines } from '@/components/parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

// Real replies from the app for a sample profile.
const DEMOS = [
  { label: 'Salary, in Hindi', mood: 60, lang: 'hi', ask: 'बेटा जी, कितना कमाते हो?', kind: 'You hear', line: 'मैं हर महीने लगभग 80,000 रुपये कमाता हूँ।', means: 'I earn about 80,000 rupees every month.' },
  { label: 'Home, in Tamil', mood: 75, lang: 'ta', ask: 'வீடு சொந்த வீடா, வாடகை வீடா?', kind: 'You hear', line: 'நான் பெங்களூரில் ஒரு வாடகை வீட்டில் வசிக்கிறேன்.', means: 'I live in a rented house in Bengaluru.' },
  { label: 'Something you never told it', mood: 30, lang: 'hi', ask: 'कौन सी गाड़ी है तुम्हारे पास?', kind: 'You hear the question, then the best reply', line: 'मेरे पास कोई गाड़ी नहीं है।', means: 'I do not have any car. Not true? Say “two” or tap another reply.' },
  { label: 'Dowry', mood: 90, lang: 'hi', ask: 'दहेज में क्या चाहिए?', kind: 'You hear', line: 'हमारी कोई माँग नहीं है। हम दहेज के ख़िलाफ़ हैं।', means: 'We want nothing. We are against dowry.' },
];
const TOOLS = [
  { icon: MapPinIcon, href: '/prepare.html', when: 'Before', title: 'Know their culture', text: 'What they wear, eat, sing and watch, in photos. Then a guide to their own town, looked up on the web.', go: 'Prepare' },
  { icon: MicIcon, href: '/introduction.html', when: 'Before', title: 'Introduce yourself', text: 'Talk for 28 seconds. Get it back in their language, in your own voice, to send to the family.', go: 'Record yours' },
  { icon: UsersIcon, href: '/practice.html', when: 'Before', title: 'Practise with the family', text: 'A strict father, a sweet mother and a nosy aunty, in 11 languages. See exactly which answer hurt you.', go: 'Meet them' },
  { icon: EarIcon, href: '/earpiece.html', when: 'During', title: 'Wear the earpiece', text: 'It listens on its own, answers in about a second, and shows you what you are saying.', go: 'Set it up', isMain: true },
  { icon: HeartHandshakeIcon, href: '/together.html', when: 'After', title: 'Just you two', text: 'Eight big questions, from money to children. Each of you answers alone, then see where you agree.', go: 'Talk it through' },
  { icon: HistoryIcon, href: '/earpiece.html', when: 'After', title: 'Look back', text: 'See what you had to answer alone, what they may ask next, and what you could ask them.', go: 'After the meeting' },
];
const PROMISES = [
  ['Only your facts.', 'A second AI model checks each answer against what you wrote. If your details do not cover a question, it whispers the most likely reply, and shows others in case that one is not true.'],
  ['No dowry.', 'Whoever asks, in whatever language, the answer is a firm no.'],
  ['Use it openly.', 'Tell the family it is on, like you would with an interpreter. What they say is sent to Sarvam to be understood. This app does not save it.'],
];

function Home() {
  const [chosen, setChosen] = useState('0');
  const demo = DEMOS[chosen];
  return (
    <Layout page="home">
      <section className="bg-marigold">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-8 pb-6 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <h1 className="text-5xl leading-[1.05] font-extrabold sm:text-6xl">They ask. Your earphones answer.</h1>
            <p className="mt-4 max-w-prose text-lg">Meeting the family of the person you may marry, and they speak another language? Haan Ji Uncle hears 10 Indian languages and English, with early support for 7 more, and helps you answer in theirs.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg"><a href="/earpiece.html"><EarIcon />Start the earpiece</a></Button>
              <Button asChild size="lg" variant="outline"><a href="/earpiece.html#watch">Watch a live meeting</a></Button>
            </div>
          </div>
          <div>
            <Card aria-live="polite" className="gap-4 py-5">
              <CardHeader className="px-5"><CardDescription className="text-[15px]">They ask</CardDescription><CardTitle lang={demo.lang} className="font-sans text-xl leading-snug">{demo.ask}</CardTitle></CardHeader>
              <CardContent className="px-5">
                <div className="min-h-36 rounded-lg bg-plum p-4 text-white">
                  <p className="flex items-center gap-2 text-[15px] font-semibold text-marigold"><EarIcon className="size-4 shrink-0" />{demo.kind}</p>
                  <p lang={demo.lang} className="mt-1 text-xl leading-snug font-semibold">{demo.line}</p>
                  <p className="mt-1.5 text-[15px] text-[#f3cddb]">{demo.means}</p>
                </div>
              </CardContent>
            </Card>
            <p id="examples" className="mt-3 text-[15px] font-semibold">Example answers from a sample profile</p>
            <ToggleGroup type="single" value={chosen} onValueChange={(value) => value && setChosen(value)} aria-labelledby="examples" spacing={2} className="mt-2 w-full flex-wrap justify-start">
              {DEMOS.map(({ label }, i) => <ToggleGroupItem key={label} value={String(i)} className="h-10 bg-white px-3 text-[15px] hover:bg-secondary hover:text-plum data-[state=on]:bg-plum data-[state=on]:text-white">{label}</ToggleGroupItem>)}
            </ToggleGroup>
          </div>
        </div>
      </section>
      <Family mood={demo.mood} />
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-bold sm:text-4xl">Before, during and after the meeting</h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map(({ icon: Icon, href, when, title, text, go, isMain }) => (
            <a key={title} href={href} className="group rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Card className={cn('h-full gap-4 transition-shadow group-hover:shadow-lg', isMain && 'border-primary bg-primary text-white')}>
                <CardHeader>
                  <div className="mb-2 flex items-center justify-between"><Icon className="size-6" /><Badge variant="secondary" className="text-sm">{when}</Badge></div>
                  <CardTitle className="font-title text-xl">{title}</CardTitle>
                  <CardDescription className={cn('text-base', isMain && 'text-white')}>{text}</CardDescription>
                </CardHeader>
                <CardFooter className={cn('mt-auto gap-1.5 font-semibold text-primary', isMain && 'text-white')}>{go}<ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-1" /></CardFooter>
              </Card>
            </a>
          ))}
        </div>
      </section>
      <section className="bg-plum text-white">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-3xl font-bold sm:text-4xl">It will not lie for you</h2>
          <ul className="mt-7 grid gap-8 md:grid-cols-3">
            {PROMISES.map(([title, text]) => <li key={title}><h3 className="text-xl font-bold text-marigold">{title}</h3><p className="mt-1.5">{text}</p></li>)}
          </ul>
          <p className="mt-10 border-t border-white/25 pt-6">Pushed to say yes, or asked for dowry? In India, call <Helplines />.</p>
        </div>
      </section>
      <footer className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-6"><BookOpenIcon className="size-4 shrink-0" /><p>Built with Sarvam AI for the Sarvam Year-End Hackathon. <a className="font-semibold underline" href="https://github.com/Bhavd33p/haan-ji-uncle">See the code</a></p></footer>
    </Layout>
  );
}
mount(<Home />);
