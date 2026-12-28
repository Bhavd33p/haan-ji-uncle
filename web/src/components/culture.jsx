// A first look at the family's culture: photos, dress, food, customs, and songs and films to try before the visit.
import { useState } from 'react';
import { Volume2Icon } from 'lucide-react';
import { languageName } from '@shared/languages.js';
import { CULTURES, onYouTube } from '@/lib/cultures';
import photos from '@/lib/culture-photos.json';
import { Note } from './parts';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

const Away = ({ href, children }) => <a className="underline underline-offset-3" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
const Part = ({ title, children }) => <Card className="gap-2"><CardHeader><CardTitle className="font-title text-xl"><h3>{title}</h3></CardTitle></CardHeader><CardContent>{children}</CardContent></Card>;
const Links = ({ items }) => <ul className="space-y-2">{items.map(([name, from, search]) => <li key={name}><Away href={onYouTube(...search)}>{name}</Away>{from && <span className="text-muted-foreground">, {from}</span>}</li>)}</ul>;

export function Culture({ onHear }) {
  const [language, setLanguage] = useState('ml-IN');
  const { place, hello, dress, food, know, films, songs, videos } = CULTURES[language];
  const name = languageName(language);
  return (
    <section className="mt-7">
      <p id="culture-language" className="text-base font-semibold">They speak</p>
      <ToggleGroup type="single" value={language} onValueChange={(value) => value && setLanguage(value)} aria-labelledby="culture-language" spacing={2} className="mt-2 w-full flex-wrap justify-start">
        {Object.keys(CULTURES).map((code) => <ToggleGroupItem key={code} value={code} className="h-10 bg-white px-3 text-[15px] hover:bg-secondary hover:text-plum data-[state=on]:bg-plum data-[state=on]:text-white">{languageName(code)}</ToggleGroupItem>)}
      </ToggleGroup>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold">{place}</h2>
        <Button type="button" variant="outline" onClick={() => onHear(hello[0], language)}><Volume2Icon />Say hello: {hello[1]}</Button>
      </div>
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {photos[language].map(({ src, alt, by, licence, page }) => (
          <li key={src}>
            <figure>
              <img src={src} alt={alt} loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-secondary object-cover object-[50%_25%]" />
              <figcaption className="mt-1.5 leading-snug">{alt}<span className="block text-sm text-muted-foreground">Photo: <Away href={page}>{by}, {licence}</Away></span></figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Part title="What they often wear"><p>{dress}</p></Part>
        <Part title="What you may be served"><p>{food}</p></Part>
        <Part title="Good to know"><ul className="list-disc space-y-1.5 pl-5">{know.map((line) => <li key={line}>{line}</li>)}</ul></Part>
        <Part title="Songs they are likely to know"><Links items={songs.map(([song, from]) => [song, from, [song, from, name, 'song']])} /></Part>
        <Part title="Films to watch"><Links items={films.map((film) => [film, '', [film, name, 'film trailer']])} /></Part>
        <Part title="See it on video"><Links items={videos.map((video) => [video, '', [video]])} /></Part>
      </div>
      <Note className="mt-3">Songs, films and videos open as a YouTube search. Every family is different, so use this to start a conversation, not to guess.</Note>
    </section>
  );
}
