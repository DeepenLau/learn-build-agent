'use client';

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { useGroupRef, type Layout } from 'react-resizable-panels';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { parsePanelSizes, panelLayoutKey, practiceLayoutKey } from '@/lib/course/panel-layout';

function subscribe(callback: () => void) {
  const media = matchMedia('(min-width: 900px)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
function isDesktop() { return matchMedia('(min-width: 900px)').matches; }
function serverDesktop() { return false; }

const groupSettings = {
  course: { roles: ['directory', 'lesson', 'practice'], count: 3, storageKey: panelLayoutKey, orientation: 'horizontal' },
  practice: { roles: ['editor', 'results'], count: 2, storageKey: practiceLayoutKey, orientation: 'vertical' },
} as const;

function SavedPanels({ lessonId, kind, directoryCollapsed = false, children }: { lessonId: string; kind: keyof typeof groupSettings; directoryCollapsed?: boolean; children: ReactNode }) {
  const desktop = useSyncExternalStore(subscribe, isDesktop, serverDesktop);
  const group = useGroupRef();
  const restored = useRef(false);
  const preferredSizes = useRef<number[]>(kind === 'course' ? [16, 38, 46] : [60, 40]);
  const { roles, count, storageKey, orientation } = groupSettings[kind];
  const ids = roles.map(role => `${lessonId}-${role}`);
  function saveLayout(layout: Layout) {
    let sizes = ids.map(id => layout[id]);
    // Keep the directory's expanded share while the other two panes are resized.
    if (directoryCollapsed) {
      const directory = preferredSizes.current[0];
      const available = sizes[1] + sizes[2];
      sizes = [directory, sizes[1] / available * (100 - directory), sizes[2] / available * (100 - directory)];
    }
    if (!parsePanelSizes(JSON.stringify(sizes), count)) return;
    preferredSizes.current = sizes;
    try { localStorage.setItem(storageKey, JSON.stringify(sizes)); } catch { /* Resizing still works for this visit. */ }
  }
  useEffect(() => {
    if (!desktop) return;
    try {
      const sizes = parsePanelSizes(localStorage.getItem(storageKey), count);
      if (sizes) preferredSizes.current = sizes;
    } catch { /* Layout preferences are optional; unavailable storage must not block the lesson. */ }
    const sizes = preferredSizes.current;
    const visibleSizes = directoryCollapsed ? [0, sizes[1] / (100 - sizes[0]) * 100, sizes[2] / (100 - sizes[0]) * 100] : sizes;
    restored.current = false;
    // Apply after the panels have registered their new constraints and separator width.
    const frame = requestAnimationFrame(() => {
      group.current?.setLayout(Object.fromEntries(
        roles.map((role, index) => [`${lessonId}-${role}`, visibleSizes[index]]),
      ));
      restored.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [desktop, lessonId, group, roles, count, storageKey, directoryCollapsed]);
  return <ResizablePanelGroup
    id={`${kind}-panels-${lessonId}`}
    className={`${kind}-panels`}
    orientation={orientation}
    disabled={!desktop}
    groupRef={group}
    resizeTargetMinimumSize={{ fine: 12, coarse: 24 }}
    onLayoutChanged={(layout, meta) => {
      if (!desktop || !restored.current || !meta.isUserInteraction) return;
      saveLayout(meta.requestedLayout ?? layout);
    }}
    onDoubleClick={event => {
      // The library resets through its imperative API, outside the user-interaction callback.
      const handle = event.target instanceof Element ? event.target.closest('.course-resize-handle') : null;
      if (desktop && handle?.closest('[data-group]') === event.currentTarget) {
        const layout = group.current?.getLayout();
        if (layout) saveLayout(layout);
      }
    }}
  >{children}</ResizablePanelGroup>;
}

export function CoursePanels({ lessonId, directoryCollapsed = false, children }: { lessonId: string; directoryCollapsed?: boolean; children: ReactNode }) {
  return <SavedPanels lessonId={lessonId} kind="course" directoryCollapsed={directoryCollapsed}>{children}</SavedPanels>;
}

export function PracticePanels({ lessonId, editor, results }: { lessonId: string; editor: ReactNode; results: ReactNode }) {
  const desktop = useSyncExternalStore(subscribe, isDesktop, serverDesktop);
  return <SavedPanels lessonId={lessonId} kind="practice">
    <ResizablePanel id={`${lessonId}-editor`} className="practice-editor-pane" defaultSize="60%" minSize={desktop ? 240 : 0} style={{ overflow: 'hidden' }}>
      {editor}
    </ResizablePanel>
    <CourseResizeHandle label="调整代码与结果高度" axis="height" />
    <ResizablePanel id={`${lessonId}-results`} className="practice-results-pane" defaultSize="40%" minSize={desktop ? 160 : 0} style={{ overflow: 'hidden' }}>
      {results}
    </ResizablePanel>
  </SavedPanels>;
}

export function CoursePanel({ id, kind, hiddenOnMobile = false, collapsed = false, children }: {
  id: string; kind: 'directory' | 'lesson' | 'practice'; hiddenOnMobile?: boolean; collapsed?: boolean; children: ReactNode;
}) {
  const desktop = useSyncExternalStore(subscribe, isDesktop, serverDesktop);
  const defaults = { directory: '16%', lesson: '38%', practice: '46%' };
  const minimums = { directory: 160, lesson: 240, practice: 320 };
  return <ResizablePanel
    id={id}
    data-course-pane={kind}
    data-mobile-hidden={hiddenOnMobile || undefined}
    inert={collapsed || undefined}
    className="course-pane-content"
    style={{ overflow: 'hidden' }}
    defaultSize={defaults[kind]}
    minSize={desktop && !collapsed ? minimums[kind] : 0}
    maxSize={desktop && collapsed ? 0 : undefined}
  >{children}</ResizablePanel>;
}

export function CourseResizeHandle({ label, axis = 'width', hidden = false }: { label: string; axis?: 'width' | 'height'; hidden?: boolean }) {
  return <ResizableHandle hidden={hidden} disabled={hidden} className="course-resize-handle" aria-label={label} title={`${label}，可拖动或用方向键调整，双击恢复默认${axis === 'height' ? '高度' : '宽度'}`} />;
}
