import { memo, useEffect, useRef } from 'react';
import { cn } from 'cn';
import { familyDrawing, guestDrawing, setMood } from '@/lib/drawings';

const Drawing = memo(({ html, ...props }) => <div {...props} dangerouslySetInnerHTML={{ __html: html }} />);

export function Family({ person = 'father', mood = 50, portrait = false, className }) {
  const box = useRef(null);
  useEffect(() => setMood(box.current, mood), [person, mood]);
  return <div ref={box} className={className}><Drawing className={cn('room', portrait && 'portrait overflow-hidden rounded-xl')} html={familyDrawing(person)} /></div>;
}

export const Guest = ({ speaksAs, className }) => <Drawing aria-hidden="true" className={cn('guest', className)} html={guestDrawing(speaksAs)} />;
