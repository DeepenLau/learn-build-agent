'use client';

import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { CourseLink as Link } from '@/components/course/course-link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ThemePreference = 'system' | 'light' | 'dark';

const themeStorageKey = 'agent-lab:theme:v1';
const themeCycle: readonly ThemePreference[] = ['system', 'light', 'dark'];
const themeLabels: Record<ThemePreference, string> = {
  system: '跟随系统',
  light: '浅色',
  dark: '深色',
};

function isThemePreference(value: string | null | undefined): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function readDomTheme(): ThemePreference {
  if (typeof document === 'undefined') return 'system';
  const current = document.documentElement.dataset.theme;
  if (isThemePreference(current)) return current;
  try {
    const stored = localStorage.getItem(themeStorageKey);
    if (isThemePreference(stored)) return stored;
  } catch {
    /* ignore storage errors */
  }
  return 'system';
}

function subscribeTheme(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === themeStorageKey) {
      const next = isThemePreference(event.newValue) ? event.newValue : 'system';
      document.documentElement.dataset.theme = next;
      callback();
    }
  };
  window.addEventListener('course-theme', callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('course-theme', callback);
    window.removeEventListener('storage', onStorage);
  };
}

export function applyThemePreference(next: ThemePreference) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = next;
  }
  try {
    localStorage.setItem(themeStorageKey, next);
  } catch {
    /* ignore storage errors */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('course-theme'));
  }
}

export function useThemePreference() {
  const theme = useSyncExternalStore(subscribeTheme, readDomTheme, () => 'system' as const);

  useEffect(() => {
    const saved = readDomTheme();
    if (document.documentElement.dataset.theme !== saved) {
      document.documentElement.dataset.theme = saved;
      window.dispatchEvent(new Event('course-theme'));
    }
  }, []);

  return {
    theme,
    label: themeLabels[theme],
    setTheme: applyThemePreference,
    cycleTheme: () => {
      const next = themeCycle[(themeCycle.indexOf(theme) + 1) % themeCycle.length];
      applyThemePreference(next);
    },
  };
}

export function ThemeToggle({
  showLabel = false,
  className,
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const { theme, label, cycleTheme } = useThemePreference();
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? 'sm' : 'icon-sm'}
      onClick={cycleTheme}
      aria-label={`切换外观主题，当前为${label}`}
      title={`外观主题：${label}（点击切换）`}
      className={cn('text-muted-foreground hover:text-foreground', className)}
    >
      <Icon className="size-4" aria-hidden="true" />
      {showLabel ? <span className="text-xs">{label}</span> : null}
    </Button>
  );
}

export interface AppTopRailProps {
  /** Optional control rendered to the left of the brand mark (e.g. workspace drawer trigger). */
  leading?: ReactNode;
  brandHref?: string;
  brandLabel?: string;
  brandMark?: string;
  onBrandClick?: () => void;
  /** Content anchored immediately right of the brand coordinate (nav links, breadcrumbs, stage picker). */
  left?: ReactNode;
  /** Optional centered slot. */
  center?: ReactNode;
  /** Right-aligned action controls (records modal, model settings, CTA). */
  right?: ReactNode;
  showThemeToggle?: boolean;
  sticky?: boolean;
  className?: string;
  innerClassName?: string;
}

/**
 * Shared 48px single-rail header primitive used across outer entry pages,
 * the conversational lesson workspace, and the business assistant experience.
 */
export function AppTopRail({
  leading,
  brandHref = '/',
  brandLabel = 'Agent Lab',
  brandMark = '{}',
  onBrandClick,
  left,
  center,
  right,
  showThemeToggle = true,
  sticky = true,
  className,
  innerClassName,
}: AppTopRailProps) {
  return (
    <header
      className={cn(
        'bp-top-rail w-full shrink-0',
        sticky && 'sticky top-0 z-30',
        className,
      )}
    >
      <div className={cn('flex min-w-0 flex-1 items-center justify-between gap-3', innerClassName)}>
        <div className="flex min-w-0 items-center gap-2.5">
          {leading}
          <Link
            href={brandHref}
            onClick={onBrandClick}
            className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold tracking-[-0.02em] text-foreground no-underline hover:opacity-90"
          >
            <span
              aria-hidden="true"
              className="grid size-6 shrink-0 place-items-center rounded-[5px] bg-foreground font-mono text-xs font-semibold text-background"
            >
              {brandMark}
            </span>
            <span>{brandLabel}</span>
          </Link>
          {left ? <div className="flex min-w-0 items-center gap-2">{left}</div> : null}
        </div>

        {center ? <div className="flex min-w-0 items-center justify-center gap-2">{center}</div> : null}

        <div className="flex shrink-0 items-center gap-2">
          {right}
          {showThemeToggle ? <ThemeToggle /> : null}
        </div>
      </div>
    </header>
  );
}
