import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as rules from '../src/meeting.js';

const all = (value) => Object.fromEntries(Object.keys(rules.MARKS).map((id) => [id, value]));
const say = (meeting, marks, interrupted = false) => rules.recordAnswer(meeting, { heard: 'x', marks, interrupted });

test('good answers raise the mood, bad ones lower it, interruptions cost extra', () => {
  assert.equal(rules.moodChange(all(1), false), 12);
  assert.equal(rules.moodChange(all(0), false), -24);
  assert.equal(rules.moodChange(all(0.5), true), -6);
});

test('an unscored answer leaves the mood alone', () => {
  const meeting = rules.createMeeting({ name: 'A' });
  say(meeting, null);
  assert.equal(meeting.mood, rules.START_MOOD);
  assert.equal(rules.weakestTurn(meeting), null);
});

test('the meeting ends after the last question with a yes', () => {
  const meeting = rules.createMeeting({ name: 'A' });
  for (const _ of rules.QUESTIONS) say(meeting, all(0.7));
  assert.ok(meeting.done);
  assert.equal(rules.verdict(meeting), 'yes');
});

test('he walks out when the mood collapses', () => {
  const meeting = rules.createMeeting({ name: 'A' });
  say(meeting, all(0));
  say(meeting, all(0));
  assert.ok(meeting.done);
  assert.equal(rules.verdict(meeting), 'walkout');
});

test('the weakest scored answer is found', () => {
  const meeting = rules.createMeeting({ name: 'A' });
  [all(0.8), null, all(0.2), all(0.4)].forEach((marks) => say(meeting, marks));
  assert.equal(rules.weakestTurn(meeting), 2);
});
