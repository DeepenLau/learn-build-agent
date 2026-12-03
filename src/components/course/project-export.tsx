'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ProjectSource } from '@/lib/execution/types';
import { downloadProjectExportArchive } from '@/lib/project-course/download-export';

export function ProjectExport({ project, baseline, label = '下载当前工程' }: { project: ProjectSource; baseline?:ProjectSource; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function download() {
    setBusy(true); setMessage('');
    try {
      await downloadProjectExportArchive(project, {
        baseline,
        errorMessage: '工程导出失败，请检查文件路径与大小后重试。',
      });
      setMessage(`已导出工程 ${project.version}。解压后按 README.md 安装并启动。`);
    } catch (error) { setMessage(error instanceof Error ? error.message : '导出失败，请重试。'); }
    finally { setBusy(false); }
  }
  return <div><Button variant="outline" disabled={busy} onClick={() => void download()}><Download size={14} />{busy ? '导出中…' : label}</Button><p className="text-sm text-muted-foreground" role="status">{message}</p></div>;
}
