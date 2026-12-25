# Rishta Simulator

Help for your first rishta meeting, in two parts:

- **Earpiece:** uncle ji asks "kitna kamate ho?" in any of 10 Indian languages or English. You hear a short, true answer in your earphones, in his language, and say it yourself.
- **Practice:** Sharma ji asks six questions by voice, cuts you off when you ramble, and his mood changes with every answer. A replay shows where you lost him.

## The earpiece

- **Hands-free.** It listens, waits for a question, and stays quiet for small talk and your own replies.
- **Only your facts.** It answers from details you wrote. A second model checks each answer before you hear it. If your details don't cover a question, it tells you what was asked and leaves the answer to you.
- **You know what you are saying.** The screen shows the answer in English letters and what it means.
- **Quick to set up.** Fill in your details from a biodata (PDF or photo) or by talking for up to 28 seconds.
- **No dowry.** That question always gets a firm refusal.

Tell the family you are using it. What they say is sent to Sarvam to be understood.

## How it uses Sarvam

| Product | Job |
|---|---|
| Saaras v4 | Hears the question and detects its language |
| Sarvam 105B | Decides if it was a question, writes the answer, explains questions you must answer yourself; plays Sharma ji and coaches you in practice |
| Prism | Checks every answer against your facts and the question; marks practice answers |
| Bulbul v4 Flash | Whispers the answer, streamed; gives Sharma ji his voice |
| Sarvam Translate and transliteration | Show what the question and answer mean, and how to say the answer |
| Document AI | Reads a biodata |
| Dictate | Turns you talking about yourself into filled-in details |

## Speed and accuracy

`npm run bench` asks 40 questions by voice: 4 questions in each of 10 languages, including one that the facts don't cover. The voices are made by Bulbul, so this is clean audio and not a test with real people in a real room.

| | First version | Now |
|---|---|---|
| Right outcome | 39/40 | 39/40 |
| Request to first sound, median | 741 ms | 461 ms |
| Request to first sound, 95th percentile | 941 ms | 652 ms |
| He stops talking to first sound | about 1.6 s | about 0.85 s |

The last row is estimated for the first version (a 0.9 s pause plus the request) and measured in the browser for this one, on three questions. The miss in both runs is a short Telugu question heard as Kannada. Choosing "They mostly speak: Telugu" makes it hear that clip correctly.

What made it faster:

1. **Work starts at the first short pause** (0.45 s) and is thrown away if he carries on. Nothing plays until 0.9 s of quiet.
2. **Speech is streamed.** The first sound arrives in about 0.15 s instead of 0.41 s for the whole clip.
3. **Connections open when he starts talking,** which saves about 0.1 s after a quiet spell.

**Choosing a translation model.** 36 questions in 9 languages, to English:

| Model | Median | Notes |
|---|---|---|
| Sarvam 105B | 150 ms | 36/36 kept the meaning we looked for. Used for the spoken explanation, where speed matters |
| Sarvam Translate | 596 ms | 36/36. Used on screen, after the whisper, as a second opinion from a different model |
| Mayura | 655 ms | Some lines came back as Hindi in English letters, or with a changed meaning. Not used |

## Run it

Needs Node.js 20.6 or newer. There is nothing to install.

1. Copy `.env.example` to `.env` and add your Sarvam API key.
2. Run `npm start` and open the address it prints. The earpiece is at `/earpiece.html`.
3. Run `npm test` for the tests, or `npm run bench` with the app running.

Browsers allow the microphone only on `localhost` or HTTPS. If you wear earphones with a microphone, pick the phone's or laptop's own microphone so it hears the other person.

## Privacy

- **Your details** stay in your browser and are sent with each question. Your phone number is never put in a prompt; it is only turned into speech when someone asks for it.
- **Recordings and biodatas** go to Sarvam. The app does not store them.
- **Practice** keeps its transcript in memory for up to an hour and never writes it to disk.

## Not tested yet

Real voices in a noisy room, and the earpiece on a phone.
