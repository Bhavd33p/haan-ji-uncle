import { LANGUAGES } from './languages.js';

// Adds the languages after any option already in the menu. Those read by a borrowed voice are grouped apart.
export function fillLanguages(select, chosen) {
  const borrowed = document.createElement('optgroup');
  borrowed.label = 'Early support, borrowed voice';
  for (const [code, { name, voice }] of Object.entries(LANGUAGES)) (voice ? borrowed : select).append(new Option(name, code, false, code === chosen));
  select.append(borrowed);
}
