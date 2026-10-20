'use client';

import { CourseLink as Link } from '@/components/course/course-link';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { BookOpen, PanelLeft, SunMoon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { ModelSettings } from './model-settings';
import { CourseDirectory } from './course-directory';
import type { Chapter } from '@/lib/course/catalog';

function subscribeTheme(callback: () => void) { window.addEventListener('course-theme', callback); return () => window.removeEventListener('course-theme', callback); }
function ThemeControl() {
  const theme = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme ?? 'system', () => 'system');
  return <label className="theme-control"><SunMoon size={17} /><span className="sr-only">外观主题</span><select aria-label="外观主题" value={theme} onChange={event => { document.documentElement.dataset.theme = event.target.value; window.dispatchEvent(new Event('course-theme')); }}><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>;
}

export function CourseShell({ chapters, currentId, children }: { chapters: Chapter[]; currentId?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="course-app"><a className="skip-to-content" href="#course-content">跳至课时内容</a><header className="course-header">
    <div className="header-brand-group"><Sheet open={open} onOpenChange={setOpen}><SheetTrigger render={<Button variant="ghost" size="icon-sm" className="mobile-directory-trigger" aria-label="打开学习目录" />}><PanelLeft size={18} /></SheetTrigger><SheetContent side="left" className="course-drawer"><SheetHeader><SheetTitle>学习目录</SheetTitle><SheetDescription>17 章 · 208 个课时</SheetDescription></SheetHeader><CourseDirectory chapters={chapters} currentId={currentId} onNavigate={() => setOpen(false)} /></SheetContent></Sheet><Link href="/" className="course-brand"><span className="brand-mark">{'{}'}</span><strong>Agent Lab</strong><span>从 0 到 1 构建 Agent</span></Link></div>
    <div className="header-actions"><span className="no-login">无需登录，打开即学</span><Link href="/" className="overview-link"><BookOpen size={16} /><span>课程总览</span></Link><ModelSettings /><ThemeControl /></div>
  </header><main className="course-layout"><aside className="course-sidebar"><CourseDirectory chapters={chapters} currentId={currentId} /></aside><div className="course-page" id="course-content">{children}</div></main></div>;
}
