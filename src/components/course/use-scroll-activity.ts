'use client';

import { useEffect, useRef, type UIEvent } from 'react';

const scrollRegions = '.course-sidebar, .course-directory, .lesson-article, .practice-panel, .practice-settings, .data-preview, .result-content, .model-dialog, .demo-messages, pre';

export function useScrollActivity() {
  const timers = useRef(new Map<HTMLElement, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const [element, timer] of pending) {
        clearTimeout(timer);
        delete element.dataset.scrolling;
      }
      pending.clear();
    };
  }, []);

  return (event: UIEvent<HTMLElement>) => {
    const element = event.target;
    if (!(element instanceof HTMLElement) || !element.matches(scrollRegions)) return;
    clearTimeout(timers.current.get(element));
    element.dataset.scrolling = 'true';
    timers.current.set(element, setTimeout(() => {
      delete element.dataset.scrolling;
      timers.current.delete(element);
    }, 900));
  };
}
