import { projectPairRequestBytes } from '@/lib/project-course/source';
import { createProjectArchive } from '@/lib/project-course/export';

export async function POST(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: '缺少工程内容' }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > projectPairRequestBytes) { await reader.cancel(); return Response.json({ error: '工程请求过大' }, { status: 413 }); }
      chunks.push(value);
    }
    const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const archive = await createProjectArchive(value,value.baseline??value);
    return new Response(new Uint8Array(archive), { headers: { 'content-type': 'application/x-tar', 'content-disposition': 'attachment; filename="my-business-assistant.tar"', 'cache-control': 'no-store' } });
  } catch { return Response.json({ error: '工程无法导出，请检查文件路径与大小。' }, { status: 400 }); }
}
