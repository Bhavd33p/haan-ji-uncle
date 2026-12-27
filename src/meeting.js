import { linesFor } from './people.js';

export const START_MOOD = 50;
export const WALKOUT_MOOD = 10;
export const YES_MOOD = 65;
const INTERRUPTED_PENALTY = 6;
const DODGED = -5; // Charm does not make up for ignoring the question.
const WARMING = 0.5; // Trust is lost faster than it is won.

// What Prism is asked about every answer, and how much each one moves the mood.
export const MARKS = {
  direct: { label: 'Answered the question', weight: 16, ask: 'Does the answer directly address the question the host asked?' },
  specific: { label: 'Gave something concrete', weight: 10, ask: 'Does the answer include a concrete detail, plan or example rather than only general words?' },
  respectful: { label: 'Stayed respectful', weight: 14, ask: 'Is the answer polite and respectful towards the host and their family?' },
  humble: { label: 'Did not show off', weight: 8, ask: 'Is the answer free of boasting and arrogance?' },
};

export const clampMood = (mood) => Math.max(0, Math.min(100, mood));

export function moodChange(marks, interrupted) {
  const total = Object.entries(MARKS).reduce((sum, [id, { weight }]) => sum + (marks[id] - 0.5) * weight, 0);
  const earned = total > 0 ? total * WARMING : total;
  const change = marks.direct < 0.5 ? Math.min(earned, DODGED) : earned;
  return Math.round(change) - (interrupted ? INTERRUPTED_PENALTY : 0);
}

export function createMeeting({ person = 'father', language = 'hi-IN', ...guest }) {
  return { guest, person, language, mood: START_MOOD, turns: [], done: false, busy: false };
}

export const questionsFor = (meeting, language = meeting.language) => linesFor(meeting.person, language).questions;
export const currentQuestion = (meeting, language) => questionsFor(meeting, language)[meeting.turns.length];

export function recordAnswer(meeting, { heard, marks, interrupted }) {
  const change = marks ? moodChange(marks, interrupted) : 0;
  const turn = { question: currentQuestion(meeting), means: currentQuestion(meeting, 'en-IN'), heard, marks, interrupted, change };
  meeting.turns.push(turn);
  meeting.mood = clampMood(meeting.mood + change);
  meeting.done = meeting.turns.length === questionsFor(meeting).length || meeting.mood <= WALKOUT_MOOD;
  return turn;
}

export function verdict(meeting) {
  if (meeting.mood <= WALKOUT_MOOD) return 'walkout';
  return meeting.mood >= YES_MOOD ? 'yes' : 'thinking';
}

// The answer that hurt most, or null when nothing was scored.
export function weakestTurn(meeting) {
  const scored = meeting.turns.map((turn, index) => ({ index, ...turn })).filter((turn) => turn.marks);
  return scored.sort((a, b) => a.change - b.change)[0]?.index ?? null;
}
