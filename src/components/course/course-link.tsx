'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';

// Save guards run first; execution stops only after navigation is accepted.
export function CourseLink(props: Omit<ComponentProps<typeof Link>, 'onNavigate'>) {
  return <Link {...props} onNavigate={event => {
    const destination = typeof props.href === 'string' ? props.href : props.href.pathname;
    if (destination === window.location.pathname) return;
    if (!window.dispatchEvent(new CustomEvent('course-navigation-request', { cancelable: true, detail: { destination } }))) {
      event.preventDefault();
      return;
    }
    window.dispatchEvent(new Event('course-before-navigation'));
  }} />;
}
