import assert from 'node:assert/strict';
import test from 'node:test';
import { createPolite, isCasual } from '../src/polite.js';

const quiet = () => {};
const app = (translated, chatJson) => createPolite({ sarvam: { translate: async () => translated, chatJson }, log: quiet });

test('a respectful translation is used as it is', async () => {
  const politely = app('మీ ఇల్లు చాలా బాగుంది.', () => assert.fail('not expected'));
  assert.equal(await politely('Your home is lovely', 'en-IN', 'te-IN'), 'మీ ఇల్లు చాలా బాగుంది.');
  assert.equal(await politely('नमस्ते', 'hi-IN', 'hi-IN'), 'नमस्ते');
});

test('a casual one is rewritten', async () => {
  const politely = app('నీ ఇల్లు చాలా బాగుంది.', async () => ({ line: ' మీ ఇల్లు చాలా బాగుంది. ' }));
  assert.equal(await politely('Your home is lovely', 'en-IN', 'te-IN'), 'మీ ఇల్లు చాలా బాగుంది.');
});

test('a rewrite that fails, rambles or is still casual is not used', async () => {
  const casual = 'ਤੇਰਾ ਘਰ ਸੋਹਣਾ ਹੈ।';
  for (const chatJson of [async () => { throw new Error('busy'); }, async () => ({ line: 'ਤੁਹਾਡਾ ਘਰ ਸੋਹਣਾ ਹੈ। '.repeat(3) }), async () => ({ line: casual }), async () => ({})]) {
    assert.equal(await app(casual, chatJson)('Your home is lovely', 'en-IN', 'pa-IN'), casual);
  }
});

test('only whole words count as casual', () => {
  assert.equal(isCasual('तुमचं घर सुंदर आहे', 'mr-IN'), false);
  assert.equal(isCasual('तुम्हारा घर सुंदर है', 'hi-IN'), true);
  assert.equal(isCasual('Your home', 'en-IN'), false);
});

test('the translation knows whether a man or a woman is speaking', async () => {
  let given;
  const politely = createPolite({ sarvam: { translate: async (...all) => { [, , , given] = all; return 'मैं बताऊँगा'; } } });
  await politely('I will tell you', 'en-IN', 'hi-IN', 'man');
  assert.equal(given, 'man');
});
