'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ProjectSource } from '@/lib/execution/types';

export function ProjectExport({ project, baseline, label = '下载当前工程' }: { project: ProjectSource; baseline?:ProjectSource; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function download() {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/project-export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: project.id, version: project.version, entry: project.entry, files: project.files, baseline }) });
      if (!response.ok) throw new Error('工程导出失败，请检查文件路径与大小后重试。');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = 'my-business-assistant.tar'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`已导出工程 ${project.version}。解压后按 README.md 安装并启动。`);
    } catch (error) { setMessage(error instanceof Error ? error.message : '导出失败，请重试。'); }
    finally { setBusy(false); }
  }
  return <div><Button variant="outline" disabled={busy} onClick={() => void download()}><Download size={14} />{busy ? '导出中…' : label}</Button><p className="text-sm text-muted-foreground" role="status">{message}</p></div>;
}
