'use client';

import { useMemo, useState } from 'react';
import { CheckIcon, GlobeIcon, SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useI18n } from '@/components/i18n-provider';
import { LOCALE_META, LOCALES, type Locale } from '@/i18n/config';
import { localizedPath, setLocaleCookie, stripLocale } from '@/i18n/routing';
import { cn } from '@/lib/utils';

/**
 * Language switcher for `(app)` pages (course catalog & lesson workspace).
 * Uses Base UI Popover + Lucide icons matching the workspace design system.
 */
export function AppLanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, messages } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LOCALES;
    return LOCALES.filter((code) => {
      const m = LOCALE_META[code];
      return (
        code.toLowerCase().includes(q) ||
        m.nativeName.toLowerCase().includes(q) ||
        m.englishName.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const switchTo = (next: Locale) => {
    setOpen(false);
    setQuery('');
    setLocaleCookie(next);
    if (next === locale) return;
    const rest = stripLocale(window.location.pathname);
    const target = localizedPath(next, rest) + window.location.search + window.location.hash;
    window.location.assign(target);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={messages.common.switchLanguage}
            title={messages.common.switchLanguage}
            className="gap-1.5"
          />
        }
      >
        <GlobeIcon />
        <span className={cn(compact ? 'max-lg:sr-only' : 'max-sm:sr-only')}>
          {LOCALE_META[locale].nativeName}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 gap-0 p-0 sm:w-80">
        <div className="flex items-center gap-2 border-b px-2.5 py-2">
          <SearchIcon className="size-3.5 flex-none text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={messages.common.searchLanguage}
            aria-label={messages.common.searchLanguage}
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
        <div className="grid max-h-72 grid-cols-2 gap-0.5 overflow-auto p-1.5" role="listbox" aria-label={messages.common.switchLanguage}>
          {filtered.length === 0 ? (
            <p className="col-span-2 px-2 py-4 text-center text-xs text-muted-foreground">
              {messages.common.noLanguageMatch}
            </p>
          ) : (
            filtered.map((code) => {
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
                  onClick={() => switchTo(code)}
                  className={cn(
                    'flex items-center justify-between gap-1.5 rounded-sm px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted',
                    active && 'bg-primary-soft font-medium text-primary-soft-foreground',
                  )}
                >
                  <span className="min-w-0 truncate">{meta.nativeName}</span>
                  {active ? (
                    <CheckIcon className="size-3.5 flex-none" />
                  ) : (
                    <span className="flex-none font-mono text-[10px] text-muted-foreground">{code}</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
