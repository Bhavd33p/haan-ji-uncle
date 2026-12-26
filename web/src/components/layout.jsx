import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { cn } from 'cn';
import '../style.css';

const LINKS = [['earpiece', 'Earpiece'], ['prepare', 'Prepare'], ['practice', 'Practice'], ['introduction', 'Intro'], ['together', 'Couple']];

// `stage` is the dark room used during a meeting, without the menu, so nothing is tapped by mistake.
export function Layout({ page, stage = false, children }) {
  return (
    <div className={cn('min-h-dvh', stage && 'stage')}>
      <a href="#main" className="absolute -left-[999px] z-50 rounded-md bg-white p-3 text-plum focus:top-3 focus:left-3">Skip to content</a>
      <header className="bg-marigold text-plum">
        <div className={cn('mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 px-4', stage ? 'py-1.5' : 'py-2.5')}>
          <a href="/" className="rounded-md font-title text-2xl font-extrabold">Haan Ji Uncle</a>
          {!stage && (
            <nav aria-label="Main" className="-mx-2.5 flex">
              {LINKS.map(([name, label]) => (
                <a key={name} href={`/${name}.html`} aria-current={name === page ? 'page' : undefined}
                  className="rounded-md px-2.5 py-2 font-semibold hover:bg-plum/10 aria-[current=page]:bg-plum aria-[current=page]:text-white max-sm:text-[15px]">{label}</a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}

export function mount(page) {
  createRoot(document.getElementById('root')).render(<StrictMode>{page}</StrictMode>);
}
