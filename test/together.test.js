import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare } from '../src/together.js';

const fake = ({ verdict = 'agree', same = 0.95, talk = 'Where should we live?' } = {}) => ({
  chatJson: async () => ({ verdict, talk }), decide: async () => { if (same === null) throw new Error('down'); return { same }; }, translate: async (text, from, to) => `${to}: ${text}`,
});
const couple = (first, second) => ({ first: { language: 'hi-IN', answers: first }, second: { language: 'ta-IN', answers: second } });
const home = (result) => result.topics.find(({ id }) => id === 'home');
const both = couple({ home: 'Jaipur' }, { home: 'Chennai' });

test('they agree only when both models think so', async () => {
  assert.equal(home(await compare(fake(), both)).verdict, 'agree');
  assert.equal(home(await compare(fake({ same: 0.4 }), both)).verdict, 'differ');
  assert.equal(home(await compare(fake({ same: null }), both, () => {})).verdict, 'differ');
});

test('each answer and each question to talk about is put in the other language', async () => {
  const topic = home(await compare(fake({ verdict: 'differ' }), both));
  assert.deepEqual(topic.answers.map(({ translated }) => translated), ['ta-IN: Jaipur', 'hi-IN: Chennai']);
  assert.deepEqual(topic.talk, ['hi-IN: Where should we live?', 'ta-IN: Where should we live?']);
});

test('a topic that either person skipped does not show what the other one said', async () => {
  const result = await compare(fake(), couple({ home: 'Jaipur', money: 'Secret' }, { home: 'Chennai', money: ' ' }));
  assert.deepEqual(result.topics.find(({ id }) => id === 'money'), { id: 'money', verdict: 'skipped' });
});

test('nothing in common to compare, or no language, is refused', async () => {
  await assert.rejects(compare(fake(), couple({ home: 'Jaipur' }, { money: 'Shared' })), /same topic/);
  await assert.rejects(compare(fake(), { first: { language: 'xx' }, second: {} }), /language/);
});

test('something to know is shown to both and never judged', async () => {
  const result = await compare(fake({ verdict: 'differ' }), couple({ tell: 'A loan' }, { tell: 'Thyroid' }));
  const told = result.topics.find(({ id }) => id === 'tell');
  assert.equal(told.verdict, 'shared');
  assert.equal(told.answers[0].translated, 'ta-IN: A loan');
  assert.equal(told.talk, undefined);
});
