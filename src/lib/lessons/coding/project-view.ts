import { diffLines } from 'diff';
import type { BillingProjectLocale, ProjectLocale } from '@/i18n/runtime/types';
import type { FileChanges } from '../runner';
import type { Lesson } from '../types';
import { BILLING_PROJECT_FILES, buildBillingProjectFiles } from '../harness/project';
import { billingAddedPaths, billingHiddenFiles } from '../harness/project-files';
import { buildProjectFiles, CWD, PROJECT_FILES } from './project';
import { addedPaths, hiddenFiles } from './project-files';

// 「项目」页签用的数据：某一课起点时项目里有哪些文件、上一次运行改了哪些，以及目录树和逐行对比

export type FileStatus = 'added' | 'modified' | 'removed';
export interface ProjectFile {
  path: string;
  content: string;
  /** 运行后的视图里，和起点相比的变化。 */
  status?: FileStatus;
  /** 运行改动之前的内容，改过和删掉的文件才有。 */
  before?: string;
  /** 这一课新加进项目的文件。 */
  isNew?: boolean;
}

const byPath = (a: ProjectFile, b: ProjectFile) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

function isBillingProjectLocale(locale: ProjectLocale | BillingProjectLocale): locale is BillingProjectLocale {
  return 'skillTaxRulesMd' in locale;
}

function isShopProjectLocale(locale: ProjectLocale | BillingProjectLocale): locale is ProjectLocale {
  return 'buildStages' in locale;
}

/** 这一课起点时项目里的文件。 */
export function startFiles(lesson: Lesson, projectLocale?: ProjectLocale | BillingProjectLocale): ProjectFile[] {
  if (lesson.course === 'agent-harness') {
    const hidden = new Set(billingHiddenFiles(lesson));
    const added = new Set(billingAddedPaths(lesson));
    const baseFiles = projectLocale && isBillingProjectLocale(projectLocale)
      ? buildBillingProjectFiles(projectLocale).projectFiles
      : BILLING_PROJECT_FILES;
    return baseFiles
      .filter(([path]) => !hidden.has(path))
      .map(([path, content]) => ({ path, content, isNew: added.has(path) || undefined }))
      .sort(byPath);
  }
  const hidden = new Set(hiddenFiles(lesson));
  const added = new Set(addedPaths(lesson));
  const baseFiles = projectLocale && isShopProjectLocale(projectLocale)
    ? buildProjectFiles(projectLocale).projectFiles
    : PROJECT_FILES;
  return baseFiles.filter(([path]) => !hidden.has(path))
    .map(([path, content]) => ({ path, content, isNew: added.has(path) || undefined }))
    .sort(byPath);
}

/** 起点的文件叠上一次运行的改动：新建、改过的换成新内容，删掉的保留原内容并标出来。 */
export function afterRunFiles(start: ProjectFile[], changes: FileChanges): ProjectFile[] {
  const removed = new Set(changes.removed);
  const out = start.map((f): ProjectFile => {
    if (removed.has(f.path)) return { ...f, status: 'removed', before: f.content };
    if (f.path in changes.changed) return { ...f, content: changes.changed[f.path], status: 'modified', before: f.content };
    return f;
  });
  const known = new Set(start.map((f) => f.path));
  for (const [path, content] of Object.entries(changes.changed)) if (!known.has(path)) out.push({ path, content, status: 'added' });
  return out.sort(byPath);
}

export interface TreeNode {
  /** 显示的名字，只有一个子目录的目录会并进来，比如 home/me。 */
  name: string;
  path: string;
  children?: TreeNode[];
  file?: ProjectFile;
}

/** 按绝对路径搭目录树：目录在前、文件在后，各自按名字排；只含一个子目录的目录和它合成一行。 */
export function buildTree(files: ProjectFile[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', children: [] };
  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean);
    let node = root;
    parts.forEach((part, i) => {
      const path = '/' + parts.slice(0, i + 1).join('/');
      if (i === parts.length - 1) { node.children!.push({ name: part, path, file }); return; }
      let next = node.children!.find((c) => c.children && c.name === part);
      if (!next) { next = { name: part, path, children: [] }; node.children!.push(next); }
      node = next;
    });
  }
  const tidy = (node: TreeNode): TreeNode => {
    if (!node.children) return node;
    let merged = node;
    while (merged.children!.length === 1 && merged.children![0].children) {
      const only = merged.children![0];
      merged = { name: merged.name ? merged.name + '/' + only.name : only.name, path: only.path, children: only.children };
    }
    const children = merged.children!.map(tidy).sort((a, b) => Number(!a.children) - Number(!b.children) || a.name.localeCompare(b.name, 'en'));
    return { ...merged, children };
  };
  // 根目录本身不合并，不然只剩 /workspace/shop 的时候整棵树就没了顶层那一行
  return root.children!.map(tidy).map((c) => (c.children ? { ...c, name: '/' + c.name } : c));
}

/** 工具参数里的路径换成绝对路径：相对路径从项目目录算起，~ 是 /home/me。 */
export function resolveProjectPath(target: string, cwd = CWD): string {
  let p = target.trim();
  if (p === '~' || p.startsWith('~/')) p = '/home/me' + p.slice(1);
  if (!p.startsWith('/')) p = cwd + '/' + p;
  const parts: string[] = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop(); else parts.push(seg);
  }
  return '/' + parts.join('/');
}

export interface DiffLine {
  kind: 'same' | 'add' | 'del';
  /** 在改之前的文件里是第几行（从 1 起），新加的行没有。 */
  oldNo?: number;
  /** 在改之后的文件里是第几行（从 1 起），删掉的行没有。 */
  newNo?: number;
}

const splitLines = (text: string) => {
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
};

/** 两个版本逐行对比，整篇都列出来，没改的行也在。 */
export function diffFileLines(before: string, after: string): DiffLine[] {
  const out: DiffLine[] = [];
  let oldNo = 0, newNo = 0;
  for (const part of diffLines(before, after)) {
    for (let i = 0; i < splitLines(part.value).length; i++) {
      if (part.added) out.push({ kind: 'add', newNo: ++newNo });
      else if (part.removed) out.push({ kind: 'del', oldNo: ++oldNo });
      else out.push({ kind: 'same', oldNo: ++oldNo, newNo: ++newNo });
    }
  }
  return out;
}

export { splitLines };
