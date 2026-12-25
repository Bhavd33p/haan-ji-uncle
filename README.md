# Rishta Simulator

A flight simulator for your first rishta meeting. Sharma ji asks six questions by voice, cuts you off when you ramble, and his mood changes with every answer. A replay then shows where you lost him, and you can try that answer again.

## How it uses Sarvam

| Product | Job |
|---|---|
| Saaras | Hears your answer, including mixed Hindi and English |
| Prism | Judges each answer on four yes/no questions |
| Sarvam 105B | Plays Sharma ji and coaches you afterwards |
| Bulbul | Gives him a voice |

Prism supplies probabilities; plain code in `src/meeting.js` turns them into the mood score.

## Run it

Needs Node.js 20.6 or newer. There is nothing to install.

1. Copy `.env.example` to `.env` and add your Sarvam API key.
2. Run `npm start` and open the address it prints.
3. Run `npm test` for the tests.

Browsers allow the microphone only on `localhost` or HTTPS.

Recordings go to Sarvam for transcription. This app keeps the transcript in memory for up to an hour after your last answer, and never writes it to disk.
