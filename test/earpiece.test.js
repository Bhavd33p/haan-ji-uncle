import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEarpiece, readPhone, inventsNumber, readFacts, repeats, withoutPetName } from '../src/earpiece.js';

const whisperWith = (reply, spoken = [], supported = 0.9, direct = 0.9) => createEarpiece({
  voice: 'v',
  log() {},
  sarvam: { chatJson: async () => reply, decide: async () => ({ supported, direct }), speakStream: async (text, options) => { spoken.push(options.language); return new Blob(['ABC']).stream(); } },
});
const facts = { income: '₹50,000 a month' };

test('only known facts are read, and tags are stripped', () => {
  assert.deepEqual(readFacts({ work: ' <b>Engineer ', hack: 'x', home: '' }), { work: 'b Engineer' });
});

test('notices numbers the guest never gave, in any script', () => {
  assert.equal(inventsNumber('मैं 50,000 कमाता हूँ', facts, ''), false);
  assert.equal(inventsNumber('मैं ५०००० कमाता हूँ', facts, ''), false);
  assert.equal(inventsNumber('৫০,০০০ টাকা', facts, ''), false);
  assert.equal(inventsNumber('I earn 80,000', facts, ''), true);
  assert.equal(inventsNumber('Yes, in 5 years', facts, 'Where will you be in 5 years?'), false);
});

test('whispers an answer in the language of the question', async () => {
  const spoken = [];
  const result = await whisperWith({ asked: true, basis: 'income', line: 'சரி' }, spoken)({ heard: '?', language: 'ta-IN', facts });
  assert.equal(result.kind, 'answer');
  assert.deepEqual(spoken, ['ta-IN']);
});

test('explains the question in the guest\'s own language when the facts do not cover it', async () => {
  const spoken = [];
  const reply = { asked: true, basis: 'not_in_facts', line: 'They are asking if you own a car.' };
  const result = await whisperWith(reply, spoken)({ heard: '?', language: 'ta-IN', facts, understands: 'en-IN' });
  assert.equal(result.kind, 'question');
  assert.deepEqual(spoken, ['en-IN']);
});

test('a dowry question always gets the fixed refusal', async () => {
  const result = await whisperWith({ asked: true, basis: 'dowry', line: 'What a lovely question' })({ heard: '?', language: 'mr-IN', facts });
  assert.match(result.line, /विरोधात/);
});

test('stays silent when nobody asked', async () => {
  assert.deepEqual(await whisperWith({ asked: false, basis: 'other', line: '' })({ heard: 'चाय लो', facts }), { heard: 'चाय लो', asked: false });
});

test('never whispers an invented number or an answer without a fact behind it', async () => {
  for (const reply of [{ basis: 'income', line: 'I earn 90,000' }, { basis: 'home', line: 'I own a house' }]) {
    const result = await whisperWith({ asked: true, ...reply })({ heard: '?', facts });
    assert.equal(result.kind, 'question');
  }
});

test('recognises the guest repeating the suggested answer, but not a new question', () => {
  const answer = 'मैं महीने का 80,000 कमाता हूँ और एक तिहाई बचा लेता हूँ।';
  assert.equal(repeats('अंकल जी, मैं महीने के 80,000 कमाता हूँ और एक तिहाई बचा लेता हूँ।', answer), true);
  assert.equal(repeats('अंकल जी, लगभग 80,000 महीना मिल जाता है।', answer), true);
  assert.equal(repeats('80,000 में घर चल जाएगा?', answer), false);
  assert.equal(repeats('और घर में कौन कौन है?', answer), false);
  assert.equal(repeats('महीने का कितना बचा लेते हो?', answer), false);
});

test('drops an answer the facts do not support', async () => {
  const reply = { asked: true, basis: 'income', line: 'I earn eight lakh' };
  assert.equal((await whisperWith(reply, [], 0.6)({ heard: '?', facts })).kind, 'question');
});

test('drops a true answer that dodges the question', async () => {
  const reply = { asked: true, basis: 'income', line: 'I like cricket' };
  assert.equal((await whisperWith(reply, [], 0.9, 0.1)({ heard: '?', facts })).kind, 'question');
});

test('answers a typed question in the language of its script', async () => {
  const dowry = whisperWith({ asked: true, basis: 'dowry', line: '' });
  assert.match((await dowry({ heard: 'दहेज में क्या चाहिए?', facts, understands: 'en-IN' })).line, /दहेज/);
  assert.match((await dowry({ heard: 'வரதட்சணை என்ன வேண்டும்?', facts, understands: 'en-IN' })).line, /வரதட்சணை/);
});

test('gives the phone number only when it is asked for, and never puts it in a prompt', async () => {
  const phone = readPhone('+91 90000-00001');
  assert.equal(phone, '9 1 9 0 0 0 0 0 0 0 0 1');
  assert.equal(readPhone('none'), '');
  const prompts = [];
  const sarvam = {
    chatJson: async (request) => { prompts.push(request.user); return { asked: true, basis: 'phone', line: '' }; },
    speakStream: async () => null,
  };
  const whisper = createEarpiece({ sarvam, voice: 'v' });
  assert.equal((await whisper({ heard: 'अपना नंबर दो?', facts, phone })).line, phone);
  await whisper({ heard: 'फिर से?', facts, phone, previous: phone });
  assert.ok(prompts.every((prompt) => !prompt.includes(phone)));
  assert.equal((await whisper({ heard: 'अपना नंबर दो?', facts })).kind, 'question');
});

test('asks again when the fact is found but the line is empty', async () => {
  const replies = [{ asked: true, basis: 'income', line: '' }, { asked: true, basis: 'income', line: 'About 50,000' }];
  const sarvam = { chatJson: async () => replies.shift(), decide: async () => ({ supported: 0.9, direct: 0.9 }), speakStream: async () => null };
  const result = await createEarpiece({ sarvam, voice: 'v' })({ heard: '?', language: 'en-IN', facts });
  assert.equal(result.line, 'About 50,000');
});

test('a pet name from the question is not said back to the family', () => {
  assert.equal(withoutPetName('बाबू, मेरे माता-पिता हैं।', 'बाबू, घर में कौन है?', 'family'), 'मेरे माता-पिता हैं।');
  assert.equal(withoutPetName('বাবা, আমি ৮০,০০০ টাকা পাই।', 'বাবা, তুমি কত পাও?', 'income'), 'আমি ৮০,০০০ টাকা পাই।');
  assert.equal(withoutPetName('ఒక చెల్లెలు ఉన్నారు నాన్నా.', 'నాన్నా, ఎవరెవరు ఉన్నారు?', 'family'), 'ఒక చెల్లెలు ఉన్నారు.');
});

test('a father, or a word nobody called the guest, stays in the answer', () => {
  assert.equal(withoutPetName('বাবা, মা এবং এক বোন আছে।', 'বাবা, বাড়িতে কে আছে?', 'family'), 'বাবা, মা এবং এক বোন আছে।');
  assert.equal(withoutPetName('बेटा होने का फ़र्ज़ है।', 'माँ-बाप के साथ रहोगे?', 'plans'), 'बेटा होने का फ़र्ज़ है।');
  assert.equal(withoutPetName('My sister has a son.', 'Son, who is at home?', 'family'), 'My sister has a son.');
});

test('an answer that is only a pet name is not emptied', () => {
  assert.equal(withoutPetName('बेटा', 'बेटा, क्या करते हो?', 'work'), 'बेटा');
});

test('asks again when the fact is found but the answer comes back empty', async () => {
  const sarvam = { chatJson: async ({ name }) => (name === 'line' ? { line: 'மாதம் 50,000' } : { asked: true, basis: 'income', line: '' }), decide: async () => ({ supported: 0.9, direct: 0.9 }), speakStream: async () => null };
  const result = await createEarpiece({ voice: 'v', log() {}, sarvam })({ heard: '?', language: 'ta-IN', facts });
  assert.equal(result.line, 'மாதம் 50,000');
});

test('looks again when a question matches a fact but is marked as not asked', async () => {
  const replies = [{ asked: false, basis: 'income', line: '' }, { asked: true, basis: 'income', line: 'About 50,000' }];
  const sarvam = { chatJson: async () => replies.shift(), decide: async () => ({ supported: 0.9, direct: 0.9 }), speakStream: async () => null };
  assert.equal((await createEarpiece({ voice: 'v', log() {}, sarvam })({ heard: 'How much?', language: 'en-IN', facts })).line, 'About 50,000');
});

test('stays silent when the question names someone else, but only if the guest gave a name', async () => {
  const sarvam = { chatJson: async () => ({ asked: true, basis: 'income', line: 'About 50,000' }), decide: async (state, questions) => ({ other: 0.97, pet: state.said_in_the_room?.startsWith('Beta') ? 0.95 : 0.05, supported: 0.9, direct: 0.9 }), speakStream: async () => null };
  const whisper = createEarpiece({ voice: 'v', log() {}, sarvam });
  assert.equal((await whisper({ heard: 'Pinky, how much do you earn?', language: 'en-IN', facts: { ...facts, name: 'Rohan' } })).asked, false);
  assert.equal((await whisper({ heard: 'Pinky, how much do you earn?', language: 'en-IN', facts })).kind, 'answer');
  assert.equal((await whisper({ heard: 'Beta, how much do you earn?', language: 'en-IN', facts: { ...facts, name: 'Rohan' } })).kind, 'answer');
});

test('a failed name check does not silence the answer', async () => {
  const sarvam = { chatJson: async () => ({ asked: true, basis: 'income', line: 'About 50,000' }), decide: async (state, questions) => { if (questions.other) throw new Error('down'); return { supported: 0.9, direct: 0.9 }; }, speakStream: async () => null };
  assert.equal((await createEarpiece({ voice: 'v', log() {}, sarvam })({ heard: 'How much?', language: 'en-IN', facts: { ...facts, name: 'Rohan' } })).kind, 'answer');
});

test('a fact it overlooked is found by the second model, and still has to pass the check', async () => {
  const using = (supported) => createEarpiece({ voice: 'v', log() {}, sarvam: { chatJson: async ({ name }) => (name === 'whisper' ? { asked: true, basis: 'not_in_facts', line: '' } : { line: 'I rent a flat' }), decide: async () => ({ covered: 0.9, supported, direct: 0.9 }), speakStream: async () => null } });
  const said = { heard: 'Own house or rented?', language: 'en-IN', facts: { home: 'Rented flat' } };
  assert.equal((await using(0.9)(said)).line, 'I rent a flat');
  assert.equal((await using(0.2)(said)).kind, 'question');
});

test('a question about a relative gets a second look, and a statement stays quiet', async () => {
  const using = (asks) => createEarpiece({ voice: 'v', log() {}, sarvam: {
    chatJson: async ({ name }) => ({ whisper: { asked: false, basis: 'not_in_facts', line: '' }, relatives: { asks, about: 'guests_relative' }, meaning: { line: 'Is your sister married?' } })[name],
    decide: async () => ({ covered: 0.02, other: 0, pet: 0 }), speakStream: async () => null,
  } });
  const said = { heard: 'आपकी बहन की शादी हो गई है?', language: 'hi-IN', facts: { family: 'One sister' }, understands: 'en-IN' };
  assert.equal((await using(true)(said)).line, 'Is your sister married?');
  assert.equal((await using(false)(said)).asked, false);
});

test('small talk is translated only when the guest wants to follow it and needs it', async () => {
  const spoken = [];
  const whisper = createEarpiece({ voice: 'v', log() {}, sarvam: {
    chatJson: async ({ name }) => (name === 'text' ? { text: 'I made payasam for you.' } : { asked: false, basis: 'other', line: '' }),
    decide: async () => ({ other: 0, pet: 0 }), speakStream: async (text, { language }) => { spoken.push([text, language]); return new Blob(['ABC']).stream(); },
  } });
  const said = { heard: 'உங்களுக்காக பாயசம் செய்தேன்.', language: 'ta-IN', facts, understands: 'en-IN' };
  assert.equal((await whisper({ ...said, follow: 'screen' })).said, 'I made payasam for you.');
  assert.deepEqual(spoken, []);
  assert.ok((await whisper({ ...said, follow: 'ear' })).audio);
  assert.deepEqual(spoken, [['I made payasam for you.', 'en-IN']]);
  for (const quiet of [{ follow: 'off' }, {}, { follow: 'ear', understands: 'ta-IN' }, { follow: 'ear', previous: said.heard }]) assert.equal((await whisper({ ...said, ...quiet })).said, undefined);
});

test('a failed translation of small talk leaves the earpiece quiet, not broken', async () => {
  const whisper = createEarpiece({ voice: 'v', log() {}, sarvam: { chatJson: async ({ name }) => { if (name === 'text') throw new Error('busy'); return { asked: false, basis: 'other', line: '' }; }, decide: async () => ({}), speakStream: async () => null } });
  assert.deepEqual(await whisper({ heard: 'சாப்பிடுங்க', language: 'ta-IN', facts, understands: 'en-IN', follow: 'ear' }), { heard: 'சாப்பிடுங்க', asked: false });
});

test('the last suggestion is shown to the model for a statement, but not next to a new question', async () => {
  const prompts = [];
  const whisper = createEarpiece({ voice: 'v', log() {}, sarvam: { chatJson: async ({ name, user }) => { if (name === 'whisper') prompts.push(user); return { asked: false, basis: 'not_in_facts', line: '' }; }, decide: async () => ({}), speakStream: async () => null } });
  await whisper({ heard: 'வாடகை வீடா?', language: 'ta-IN', facts, previous: 'I am an engineer' });
  await whisper({ heard: 'Very good.', language: 'en-IN', facts, previous: 'I am an engineer' });
  assert.deepEqual(prompts.map((prompt) => prompt.includes('<suggestion>')), [false, true]);
});
