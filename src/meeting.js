export const START_MOOD = 50;
export const WALKOUT_MOOD = 10;
export const YES_MOOD = 65;
const INTERRUPTED_PENALTY = 6;
const WARMING = 0.5; // Trust is lost faster than it is won.

export const QUESTIONS = [
  'तो बताइए, आप काम क्या करते हैं? आसान शब्दों में समझाइए।',
  'आजकल नौकरी का कोई भरोसा नहीं। कल को नौकरी चली गई, तो क्या करेंगे?',
  'शादी के बाद घर का काम कौन करेगा?',
  'अगर मेरी बेटी को दूसरे शहर में अच्छी नौकरी मिले, तो आप क्या करेंगे?',
  'आपकी माँ और मेरी बेटी की किसी बात पर न बने, तो किसकी तरफ़ होंगे?',
  'अच्छा, अब आप बताइए। हमसे कुछ पूछना है?',
];

export const INTERRUPTION = 'बस, बस! भाषण नहीं, सीधा जवाब दीजिए।';

// What Prism is asked about every answer, and how much each one moves the mood.
export const MARKS = {
  direct: { label: 'Answered the question', weight: 16, ask: 'Does the answer directly address the question the father asked?' },
  specific: { label: 'Gave something concrete', weight: 10, ask: 'Does the answer include a concrete detail, plan or example rather than only general words?' },
  respectful: { label: 'Stayed respectful', weight: 14, ask: 'Is the answer polite and respectful towards the father and his daughter?' },
  humble: { label: 'Did not show off', weight: 8, ask: 'Is the answer free of boasting and arrogance?' },
};

export const clampMood = (mood) => Math.max(0, Math.min(100, mood));

export function moodChange(marks, interrupted) {
  const total = Object.entries(MARKS).reduce((sum, [id, { weight }]) => sum + (marks[id] - 0.5) * weight, 0);
  const change = total > 0 ? total * WARMING : total;
  return Math.round(change) - (interrupted ? INTERRUPTED_PENALTY : 0);
}

export function createMeeting(guest) {
  return { guest, mood: START_MOOD, turns: [], done: false, busy: false };
}

export const currentQuestion = (meeting) => QUESTIONS[meeting.turns.length];

export function recordAnswer(meeting, { heard, marks, interrupted }) {
  const change = marks ? moodChange(marks, interrupted) : 0;
  const turn = { question: currentQuestion(meeting), heard, marks, interrupted, change };
  meeting.turns.push(turn);
  meeting.mood = clampMood(meeting.mood + change);
  meeting.done = meeting.turns.length === QUESTIONS.length || meeting.mood <= WALKOUT_MOOD;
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
