// What the guest writes about themselves. It stays in this browser.
const STORE = 'rishta-facts';
export const EMPTY = { name: '', phone: '', work: '', income: '', home: '', family: '', plans: '', habits: '', personal: '', other: '', speaksAs: 'man', understands: 'hi-IN', theySpeak: '', hears: 'both', speed: 'slow', follow: 'screen' };
export const SAMPLE = {
  ...EMPTY,
  name: 'Rohan', work: 'Software engineer at a school startup, 3 years at this job', income: 'About 80,000 rupees a month',
  home: 'Rented flat in Bengaluru, family house in Jaipur', family: 'Parents, both teachers, and one younger sister in college',
  plans: 'Stay in Bengaluru, both of us working', habits: 'Vegetarian, does not smoke or drink, loves cricket',
  personal: 'Can cook simple food, wants children in a few years', understands: 'en-IN',
};
export const COMMON = {
  work: 'What do you do?', income: 'How much do you earn?', home: 'Is your house rented?', family: 'Who is at home?',
  plans: 'Where will you live after marriage?', habits: 'Do you drink or smoke?', personal: 'Can you cook? Do you want children?', name: 'What is your name?', other: 'How old are you?',
};
export const OTHER_LIMIT = 900;
export const ready = (facts) => Object.keys(COMMON).filter((name) => facts[name]?.trim());

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return { ...EMPTY, ...Object.fromEntries(Object.entries(saved).filter(([name, value]) => name in EMPTY && typeof value === 'string')) };
  } catch { return { ...EMPTY }; }
}
export function save(facts) {
  try { localStorage.setItem(STORE, JSON.stringify(facts)); } catch { /* private browsing */ }
}
export function forget() {
  try { localStorage.removeItem(STORE); } catch { /* private browsing */ }
}
