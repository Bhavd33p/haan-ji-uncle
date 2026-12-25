// Questions the guest can ask, so the talk goes both ways. Tapping one plays it in the family's language.
import { make } from './ui.js';

const DECK = {
  'To begin': ['What do you enjoy doing on a free day?', 'What is a normal day like for you?', 'Which food could you eat every week?'],
  'Daily life': ['How would you like to share the cooking and housework?', 'Would you like to live with parents or separately?', 'Do you want to keep working after marriage?'],
  'Before you decide': ['Is this meeting your own choice?', 'How do you like to handle money and savings?', 'Would you like to have children, and when?', 'Is there anything important I should know before we decide?'],
};

export function renderDeck(box, onPick) {
  box.replaceChildren(...Object.entries(DECK).flatMap(([title, questions]) => [
    make('h3', { textContent: title }),
    make('div', { className: 'chips' }, ...questions.map((text) => {
      const chip = make('button', { type: 'button', className: 'chip', textContent: text });
      chip.onclick = () => { chip.classList.add('asked'); onPick(text); };
      return chip;
    })),
  ]));
}
