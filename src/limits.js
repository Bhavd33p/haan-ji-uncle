// Every request spends Sarvam credits, so a shared link needs a ceiling per visitor and for everyone together.
import { HttpError } from './http.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const RULES = {
  ask: { window: MINUTE, each: 60, all: 120 },
  introduction: { window: DAY, each: 3, all: 20 },
  visit: { window: DAY, each: 10, all: 150 },
  together: { window: DAY, each: 10, all: 100 },
  call: { window: DAY, each: 3, all: 20 },
};
const MESSAGES = {
  ask: 'Too many questions at once. Wait a minute and try again.',
  introduction: 'You have made enough introductions for today. Try again tomorrow.',
  visit: 'You have looked up enough places for today. Try again tomorrow.',
  together: 'You have compared enough answers for today. Try again tomorrow.',
  call: 'Sharma ji has taken enough calls today. Try the six questions instead.',
};

export function createLimits({ now = Date.now, rules = RULES } = {}) {
  const counts = new Map();
  const count = (key, window) => {
    const slot = Math.floor(now() / window);
    const entry = counts.get(key);
    const next = entry?.slot === slot ? { slot, used: entry.used + 1 } : { slot, used: 1 };
    counts.set(key, next);
    return next.used;
  };
  return function spend(kind, visitor) {
    const { window, each, all } = rules[kind];
    if (counts.size > 20_000) counts.clear();
    // The visitor is counted first, so someone who is over their own limit does not use up everyone else's.
    if (count(`${kind}:${visitor}`, window) > each || count(kind, window) > all) throw new HttpError(429, MESSAGES[kind]);
  };
}
