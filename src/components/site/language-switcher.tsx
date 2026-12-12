'use client';

import { useEffect, useRef, useState } from 'react';
import { LOCALE_META, LOCALES, type Locale } from '@/i18n/config';
import { localizedPath, setLocaleCookie, stripLocale } from '@/i18n/routing';

/**
 * Language switcher for `(site)` pages (home & course overviews).
 * Styled with `.lab-lang*` classes in `public/site.css` (no Tailwind in `(site)` layout).
 */
export function SiteLanguageSwitcher({
  locale,
  label,
}: {
  locale: Locale;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const switchTo = (next: Locale) => {
    setOpen(false);
    setLocaleCookie(next);
    if (next === locale) return;
    const rest = stripLocale(window.location.pathname);
    const target = localizedPath(next, rest) + window.location.search + window.location.hash;
    window.location.assign(target);
  };

  return (
    <div ref={rootRef} className={`lab-lang${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="lab-lang__btn"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <path d="M2 12h20" />
        </svg>
        <span className="lab-lang__current">{LOCALE_META[locale].nativeName}</span>
        <svg className="lab-lang__chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="lab-lang__menu" role="listbox" aria-label={label}>
          {LOCALES.map((code) => {
            const meta = LOCALE_META[code];
            const active = code === locale;
            return (
              <button
                key={code}
                type="button"
                role="option"
                aria-selected={active}
                lang={code}
                dir={meta.dir}
                className={`lab-lang__opt${active ? ' is-active' : ''}`}
                onClick={() => switchTo(code)}
              >
                <span className="lab-lang__name">{meta.nativeName}</span>
                <span className="lab-lang__code">{code}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
