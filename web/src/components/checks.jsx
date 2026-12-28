// Things people sometimes find out too late. Asking for proof is easier when both sides show the same papers.
import { useState } from 'react';
import { Volume2Icon } from 'lucide-react';
import { Note } from './parts';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Checkbox } from './ui/checkbox';

const CHECKS = [
  ['Job and income', 'Offer letter, a recent payslip or a tax return', 'Shall we both show each other our job letter and a recent payslip?'],
  ['An earlier marriage', 'Ask directly. If there was one, see the divorce decree or death certificate', 'Have you been married or engaged before? I will tell you about myself too.'],
  ['Loans and money promised to others', 'What is owed, to whom, and until when', 'Do you have any loans or family debts we should plan for together?'],
  ['Health', 'A check-up for both of you, with the reports shared in private', 'Shall we both get a health check-up and share the reports?'],
  ['Where and with whom you will live', 'Visit the home, and meet the people who live there', 'Could I visit the home where we would live, and meet everyone there?'],
];

export function Checks({ people, hear }) {
  const [done, setDone] = useState([]);
  return (
    <Card className="mt-5">
      <CardHeader>
        <CardTitle className="font-title text-xl"><h2>Check these before you say yes</h2></CardTitle>
        <CardDescription className="text-base">Agreeing is not the same as knowing. Do these both ways, so nobody feels accused.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        {CHECKS.map(([title, proof, ask], i) => (
          <div key={title} className="flex gap-3">
            <Checkbox id={`check-${i}`} checked={done.includes(i)} onCheckedChange={(isDone) => setDone(isDone ? [...done, i] : done.filter((one) => one !== i))} className="mt-1 size-5" />
            <div>
              <label htmlFor={`check-${i}`} className="text-lg font-semibold">{title}</label>
              <p>{proof}</p>
              <Note className="mt-1">“{ask}”</Note>
              <Button type="button" variant="outline" size="sm" className="mt-2" aria-label={`Hear how to ask about: ${title}`} onClick={() => hear(ask, people[1].language, 'en-IN', people[0].speaksAs)}><Volume2Icon />Hear it in their language</Button>
            </div>
          </div>
        ))}
        <p role="status" className="font-semibold">{done.length} of {CHECKS.length} done</p>
      </CardContent>
    </Card>
  );
}
