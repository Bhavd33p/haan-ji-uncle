# Haan Ji Uncle

**[Try it live](https://haan-ji-uncle.onrender.com)** (the first page can take up to a minute to open). Choose "Watch a live meeting": three people ask in five languages and you hear every answer. It needs no microphone and no details.

**[Watch the 94-second tour](docs/tour.mp4)**: the whole app, from the culture guide to the message afterwards. The voices are Sarvam's. There is also an older [81-second tutorial](docs/tutorial.mp4) of the earpiece alone, in five languages.

Help for the day you meet the person you may marry, and their family.

- **Prepare:** name the family's town. An agent searches the web and tells you how to greet them, what to bring, what to ask about and three lines to learn, with the pages it read.
- **Before:** practise with a strict father, a sweet mother or a nosy aunty, in any of 11 languages, with the English shown. They ask six questions, cut you off when you ramble and score each answer. Or record a 28-second introduction and get it back in the family's language, in your own voice.
- **During:** anyone in the room asks "kitna kamate ho?" in one of 10 Indian languages or English. You hear a short, true answer in your earphones, in their language, and say it yourself.
- **Just you two:** one phone, eight big questions. Each of you answers alone in your own language, by voice or typing, then you both see where you agree. Two models have to think so before it says that you do.
- **After:** see what they may ask next and what you could ask them, and send a kind message: meet again, need time, not for me, or please tell us either way.

| On a laptop | On a phone |
|---|---|
| <img src="docs/earpiece.jpg" width="560" alt="The family asks in Tamil whether the house is rented. The screen shows the answer in Tamil, how to say it and what it means."> | <img src="docs/phone.jpg" width="230" alt="The same question on a phone, with the question, answer and meaning on one screen."> |

## The problem it solves

| What goes wrong | What the app does |
|---|---|
| The families speak different languages | The earpiece tells you what they are saying, answers in their language, and shows you what you said |
| You freeze, ramble or are caught off guard | Practice meetings, and a suggested reply to questions you did not expect |
| You know little about their culture | A guide to their town, with its sources |
| The two of you never get to the hard topics: work, home, money, parents, children, housework | "Just you two": each answers alone, then both see where they agree and what to talk about |
| Health, loans or an earlier marriage come out too late | A question that asks for it now, shown only if you both answer |
| Someone asks for dowry | A firm refusal in their language, and the numbers to call |
| Nobody replies after the meeting | A kind message that says yes, no, or please tell us |

It cannot check whether someone is telling the truth, and it gives no score for a match.

## Languages

| Support | Languages |
|---|---|
| Full | Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, English |
| Early | Assamese, Urdu, Nepali, Maithili, Konkani, Dogri, Sindhi |

Sarvam understands the early ones, but has no public voice for them yet. A Hindi or Bengali voice reads them, so the accent is off. Choose the language under "They mostly speak", because some are heard as Hindi, Bengali or Punjabi otherwise. Four spoken questions in each of Odia and the seven early languages gave 31 of 32 right outcomes. The miss was a Maithili question that was heard wrongly, and the app stayed silent.

## The earpiece

- **Hands-free.** It listens, waits for a question from anyone, and stays quiet for your own replies.
- **You can follow the whole conversation.** When they say something that is not a question for you, such as "I made this payasam for you", the screen shows what it means in your language. You can have it whispered too, or turn it off. Afterwards you see everything that was said. In a check of ten such lines in ten languages, typed rather than spoken, all ten were translated and none was taken for a question. The microphone rests while a whisper plays, so it can miss what is said in those seconds.
- **Only your facts.** It answers from details you wrote. A second model checks each answer before you hear it.
- **New questions.** If your details don't cover something, it whispers the question and one best reply: first what it means, then how to say it in their language. The reply is a guess, so say it only if it is true. Other replies stay on screen: say "two", press 2 or tap one to hear it instead. The app remembers only a reply you picked. On serious topics, such as health or a past relationship, it guesses nothing and whispers a polite way to leave it for later. An insulting question gets only a polite way out.
- **You know what you are saying.** Your earphones first say what the answer means in your own language (any of 11), then the words to say, slowly enough to repeat. You can hear only one of the two, or change the speed, in the middle of a meeting. This came from someone who tried it: they could not follow the foreign sentence, and it went by too fast.
- **You can speak first too.** Say or type anything in your own language and hear it in theirs, or tap a ready question, such as how to share the housework.
- **Nothing overlooked.** Before it says that something is not in your details, a second model checks.
- **You know what you are saying.** The screen shows the answer in English letters and what it means.
- **Quick to set up.** Fill in your details from a biodata (PDF or photo) or by talking for up to 28 seconds.
- **No dowry.** That question always gets a firm refusal.
- **Quiet when it should be.** If your earphones disconnect, it stops, so an answer isn't played to the room.

Use it openly, like an interpreter, and tell the family it is on. What they say is sent to Sarvam to be understood.

## How it uses Sarvam

| Product | Job |
|---|---|
| Saaras v4 | Hears the question and detects its language |
| Sarvam 105B | Decides if it was a question, writes the answer, suggests honest replies to new questions, shows how to pronounce them; plays the practice family in 11 languages and coaches you |
| Prism | Checks every answer against your facts and the question; marks practice answers |
| Bulbul v4 Flash | Whispers the answer, streamed; gives the practice family their voices |
| Sarvam Translate | Shows what your answer means, as a second opinion from a different model |
| Document AI | Reads a biodata |
| Dictate | Turns you talking about yourself into filled-in details |
| Content Studio | Puts your spoken introduction into the family's language, in your voice |
| Token Factory (GLM 5.3 Flash) | Writes the look-back after the meeting |
| Cowork | An agent, set up by the app on first use, that searches the web about the family's town and returns a checked guide |
| Voice Agents (optional) | A free-flowing practice call with Sharma ji. Needs its own key. Tested with a 40-second call in Hindi and English, using a computer voice as the guest |

## The problems it works on

| Problem | What we found | What the app does |
|---|---|---|
| **People marry before they know each other** | Nearly 65% of women in India met their husband only at or around the wedding, and about 5% chose him without any input from their family ([IHDS 2011-12, NCAER](https://ndic.ncaer.org/how-much-agency-do-indian-women-have-in-marriage-choices/)) | **Just you two** asks both people the same eight questions, separately and in their own languages |
| **Important things come out too late** | Courts have ended marriages over [a hidden earlier marriage and a false income](https://courtbook.in/posts/delhi-hc-upholds-annulment-of-marriage-over-concealed-previous-marriage-and-false-income-details) | A list of five things to check before saying yes, with a polite way to ask each one, read aloud in the other language |
| **Families cannot talk to each other** | Someone who tried the app could not follow the foreign answer in their ear | The earpiece says what it means in your language first, then the words to say, slowly. The culture guide shows dress, food, customs, songs and films for 10 languages |

The culture guide is a starting point written by us, not by an expert from each place. Its photos are from Wikimedia Commons, each with its author and licence shown under it.

## Speed and accuracy

`npm run bench` asks 40 questions by voice: 4 questions in each of 10 languages, including one that the facts don't cover. The voices are made by Bulbul, so this is clean audio and not a test with real people in a real room.

| | First version | Now |
|---|---|---|
| Right outcome | 39/40 | 39/40 |
| Request to first sound, median | 741 ms | 662 ms |
| Request to first sound, 95th percentile | 941 ms | 1430 ms |
| They stop talking to first sound | about 1.6 s | about 0.95 s |

The answer's meaning is now translated before anything plays. Without that step, an earlier run had a median of 519 ms and a 95th percentile of 705 ms; we chose being understood over the difference.

The last row is estimated for the first version (a 0.9 s pause plus the request) and was measured in the browser on four questions before the meaning was added. An earlier run missed a short Telugu question that was heard as Kannada; choosing "They mostly speak: Telugu" helps. Results move a little between runs. The one miss this time was a Kannada question that was heard wrongly. The run before gave 40 of 40 with a median of 771 ms and a 95th percentile of 2001 ms, and four earlier ones, on slightly earlier rules, gave 37 or 38 of 40.

What made it faster:

1. **Work starts at the first short pause** (0.45 s) and is thrown away if they carry on. Nothing plays until 0.9 s of quiet.
2. **Speech is streamed.** The first sound arrives in about 0.15 s instead of 0.41 s for the whole clip.
3. **Connections open when they start talking,** which saves about 0.1 s after a quiet spell.

**Choosing a translation model.** 36 questions in 9 languages, to English:

| Model | Median | Notes |
|---|---|---|
| Sarvam 105B | 150 ms | 36/36 kept the meaning we looked for. Used for questions, spoken and on screen, and for pronunciation |
| Sarvam Translate | 596 ms | 36/36 here, though it later turned a Tamil question about a rented house into one about a one-way street. Used only to double-check the meaning of answers |
| Mayura | 655 ms | Some lines came back as Hindi in English letters, or with a changed meaning. Not used |

## Honest suggestions, checked

- **Is it a question for you?** Nine tricky lines, such as "Sharma ji, is your knee better?" and "Will you help with the housework?": all nine right, up from seven with the earlier rules. It relies on your name being in your details.
- **Questions about your relatives,** such as "Is your sister married?", were often ignored: 27 of 44 right in a test that mixed them with small talk. When the first model says nobody asked, a second request now looks only for these: 30 of 31 on a longer list. It still takes "I have a younger sister", said by the guest, for a question.
- **Is it in your details?** The checking model scored covered questions 0.48 or more and the others 0.07 or less, so the cut-off is 0.4. It used to be 0.8, which sometimes missed who is at home.
- **Example answers in practice** are fixed too. When the model wrote them, 13 of 15 had gaps in them, and once told not to leave gaps it invented a brother. Now there is one for each of the 18 questions, with the parts only you know marked in yellow.
- **The practice family's lines** were written in Hindi and English, drafted by Sarvam 105B in the other nine languages, translated back by a second model to find mistakes, and corrected. Native speakers have not checked them yet.
- **Messages to the family** use fixed wording and are only translated. An earlier version let the model write them, and it once added a son nobody had mentioned.

## Run it

Needs Node.js 20.19 or newer. The pages are built with React, Tailwind CSS and [shadcn/ui](https://ui.shadcn.com). The server uses no packages.

1. Copy `.env.example` to `.env` and add your Sarvam API key.
2. Run `npm install`.
3. Run `npm start`, which builds the pages, and open the address it prints. Choose "Try it with sample details" on the earpiece page to see it without typing.
4. Run `npm test` for the tests, or `npm run bench` with the app running.

For the optional practice call, create an agent and a key in Sarvam Voice Agents and fill in the `VOICE_AGENTS_` settings.

Browsers allow the microphone only on `localhost` or HTTPS. If you wear earphones with a microphone, pick the phone's or laptop's own microphone so it hears the other person.

## Put it online

`render.yaml` describes the app for [Render](https://render.com): connect the repo as a Blueprint and enter the keys when asked. On any other host that runs Node, build with `npm ci --include=dev && npm run build` and start with `node src/server.js`. Run one instance, because practice meetings are kept in memory.

Everyone who opens your link uses your Sarvam credits. `src/limits.js` caps questions, town look-ups, introductions and calls, for each visitor and in total.

## Privacy

- **Prepare** sends only the place and the language.
- **Your details** stay in your browser and are sent with each question. Your phone number is never put in a prompt; it is only turned into speech when someone asks for it.
- **Recordings and biodatas** go to Sarvam. The app does not store them.
- **Your introduction** is sent to Sarvam to copy your voice. You must confirm that it is your own voice.
- **The conversation** shown during and after a meeting stays on the page and disappears when you close it. Its questions and your suggested answers go to Sarvam for the look-back.
- **Practice** keeps its transcript in memory for up to an hour and never writes it to disk.

## Not tested yet

Real people in a noisy room, the earpiece on a phone, and how close the copied voice sounds.
