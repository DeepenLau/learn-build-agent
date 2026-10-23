'use client';

import { CourseLink as Link } from '@/components/course/course-link';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { BookOpen, PanelLeft, PanelLeftClose, PanelLeftOpen, SunMoon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { ModelSettings } from './model-settings';
import { ProjectDirectory } from './project-directory';
import type { ProjectNavigationItem } from '@/lib/project-course/navigation';
import { CourseDirectory } from './course-directory';
import { CoursePanel, CoursePanels, CourseResizeHandle } from './course-panels';
import { useScrollActivity } from './use-scroll-activity';
import type { Chapter } from '@/lib/course/catalog';

const directoryStateKey = 'agent-lab:directory-collapsed:v1';
let directoryCollapsedForVisit = false;
let directoryStorageUnavailable = false;
function subscribeDirectory(callback: () => void) {
  window.addEventListener('course-directory', callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener('course-directory', callback); window.removeEventListener('storage', callback); };
}
function getDirectoryCollapsed() {
  if (directoryStorageUnavailable) return directoryCollapsedForVisit;
  try { return localStorage.getItem(directoryStateKey) === 'true'; } catch { return directoryCollapsedForVisit; }
}
function setDirectoryCollapsed(collapsed: boolean) {
  directoryCollapsedForVisit = collapsed;
  try { localStorage.setItem(directoryStateKey, String(collapsed)); } catch { directoryStorageUnavailable = true; }
  window.dispatchEvent(new Event('course-directory'));
}

function subscribeTheme(callback: () => void) { window.addEventListener('course-theme', callback); return () => window.removeEventListener('course-theme', callback); }
function ThemeControl() {
  const theme = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme ?? 'system', () => 'system');
  return <label className="theme-control"><SunMoon size={17} /><span className="sr-only">外观主题</span><select aria-label="外观主题" value={theme} onChange={event => { document.documentElement.dataset.theme = event.target.value; window.dispatchEvent(new Event('course-theme')); }}><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>;
}

export function CourseShell({ chapters = [], navigation, currentId, resizable = false, archive = false, children }: { chapters?: Chapter[]; navigation?: ProjectNavigationItem[]; currentId?: string; resizable?: boolean; archive?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const onScrollCapture = useScrollActivity();
  const directoryCollapsed = useSyncExternalStore(subscribeDirectory, getDirectoryCollapsed, () => false);
  const directoryId = `course-directory-${currentId ?? 'overview'}`;
  const currentProjectId=currentId?.startsWith('project-')?currentId.slice(8):currentId;
  const renderDirectory=(onNavigate?:()=>void)=>navigation?<ProjectDirectory items={navigation} currentId={currentProjectId} onNavigate={onNavigate}/>:<CourseDirectory chapters={chapters} currentId={currentId} onNavigate={onNavigate}/>;
  const directory = <aside id={directoryId} className="course-sidebar" inert={directoryCollapsed || undefined}>{renderDirectory()}</aside>;
  return <div className="course-app" data-directory-collapsed={directoryCollapsed} onScrollCapture={onScrollCapture}><a className="skip-to-content" href="#course-content">跳至课时内容</a><header className="course-header">
    <div className="header-brand-group"><Button variant="ghost" size="icon-sm" className="desktop-directory-trigger" aria-label={directoryCollapsed ? '展开课程目录' : '收起课程目录'} title={directoryCollapsed ? '展开课程目录' : '收起课程目录'} aria-expanded={!directoryCollapsed} aria-controls={directoryId} onClick={() => setDirectoryCollapsed(!directoryCollapsed)}>{directoryCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</Button><Sheet open={open} onOpenChange={setOpen}><SheetTrigger render={<Button variant="ghost" size="icon-sm" className="mobile-directory-trigger" aria-label="打开学习目录" />}><PanelLeft size={18} /></SheetTrigger><SheetContent side="left" className="course-drawer"><SheetHeader><SheetTitle>学习目录</SheetTitle><SheetDescription>{navigation?`主线 ${navigation.filter(item=>!item.optional).length} 课 · 选做 ${navigation.filter(item=>item.optional).length} 课`:`旧版只读归档 · ${chapters.length} 章 · ${chapters.reduce((sum,chapter)=>sum+chapter.lessons.length,0)} 个课时`}</SheetDescription></SheetHeader>{renderDirectory(()=>setOpen(false))}</SheetContent></Sheet><Link href="/" className="course-brand"><span className="brand-mark">{'{}'}</span><strong>Agent Lab</strong><span>从 0 到 1 构建 Agent</span></Link></div>
    <div className="header-actions"><span className="no-login">无需登录，打开即学</span><Link href="/" className="overview-link"><BookOpen size={16} /><span>课程总览</span></Link>{archive ? <span>旧版只读归档</span> : <ModelSettings />}<ThemeControl /></div>
  </header>{resizable && currentId ? <main className="course-layout course-layout-resizable">
    <CoursePanels lessonId={currentId} directoryCollapsed={directoryCollapsed}>
      <CoursePanel id={`${currentId}-directory`} kind="directory" collapsed={directoryCollapsed}>{directory}</CoursePanel>
      <CourseResizeHandle label="调整目录与正文宽度" hidden={directoryCollapsed} />
      {children}
    </CoursePanels>
  </main> : <main className="course-layout">{directory}<div className="course-page" id="course-content">{children}</div></main>}</div>;
}
