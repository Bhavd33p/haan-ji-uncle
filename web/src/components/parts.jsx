// Small pieces that more than one page uses, built on the shadcn components.
import { cloneElement, useEffect, useId, useRef } from 'react';
import { CircleAlertIcon } from 'lucide-react';
import { cn } from 'cn';
import { LANGUAGES } from '@shared/languages.js';
import { Alert, AlertDescription } from './ui/alert';
import { Field, FieldDescription, FieldLabel } from './ui/field';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from './ui/native-select';

export const Page = ({ className, ...props }) => <div className={cn('mx-auto max-w-3xl px-4 py-8 sm:py-12', className)} {...props} />;

// Takes the focus when `focusOn` changes, so a screen reader follows a change of screen.
export function Title({ focusOn, className, ...props }) {
  const heading = useRef(null);
  const last = useRef(focusOn);
  useEffect(() => {
    if (last.current !== focusOn) heading.current.focus({ preventScroll: true });
    last.current = focusOn;
  }, [focusOn]);
  return <h1 ref={heading} tabIndex={-1} className={cn('text-4xl leading-tight font-extrabold sm:text-5xl', className)} {...props} />;
}
export const Lead = ({ className, ...props }) => <p className={cn('mt-3 max-w-prose text-lg text-muted-foreground', className)} {...props} />;
export const Note = ({ className, ...props }) => <p className={cn('text-[15px] text-muted-foreground', className)} {...props} />;

export function Labelled({ label, hint, className, children }) {
  const id = useId();
  return (
    <Field className={cn('gap-1.5', className)}>
      <FieldLabel htmlFor={id} className="text-base font-semibold">{label}</FieldLabel>
      {hint && <FieldDescription id={`${id}-hint`} className="-mt-1 text-[15px]">{hint}</FieldDescription>}
      {cloneElement(children, { id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
    </Field>
  );
}

export function Problem({ children, className }) {
  return (
    <div role="alert" className={className}>
      {children && <Alert variant="destructive" role={undefined} className="mt-4 border-destructive/40"><CircleAlertIcon /><AlertDescription className="text-base">{children}</AlertDescription></Alert>}
    </div>
  );
}

const ALL = Object.entries(LANGUAGES);
const options = (languages) => languages.map(([code, { name }]) => <NativeSelectOption key={code} value={code}>{name}</NativeSelectOption>);
// `only` limits the list. `any` adds a first choice that means no particular language.
export function LanguageSelect({ onChange, only, any, ...props }) {
  const shown = only ? ALL.filter(([code]) => only.includes(code)) : ALL;
  const borrowed = shown.filter(([, { voice }]) => voice);
  return (
    <NativeSelect onChange={(event) => onChange(event.target.value)} {...props}>
      {any && <NativeSelectOption value="">{any}</NativeSelectOption>}
      {options(shown.filter(([, { voice }]) => !voice))}
      {borrowed.length > 0 && <NativeSelectOptGroup label="Early support, borrowed voice">{options(borrowed)}</NativeSelectOptGroup>}
    </NativeSelect>
  );
}

export const Helplines = () => <><a className="font-semibold underline" href="tel:181">181</a> (women’s helpline), <a className="font-semibold underline" href="tel:15100">15100</a> (free legal aid) or <a className="font-semibold underline" href="tel:112">112</a> (emergency)</>;
