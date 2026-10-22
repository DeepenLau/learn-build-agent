export function createModelFixture(key: string, onUpdate?: () => void) {
  const stats = { calls: 0, aborted: 0, providers: [] as string[], kinds: [] as string[] };
  const transport: typeof fetch = async (url, init) => {
    stats.calls++;
    const provider = String(url).includes('deepseek.com') ? 'deepseek' : 'openai';
    stats.providers.push(provider);
    if (new Headers(init?.headers).get('authorization') !== `Bearer ${key}`) return Response.json({ error: { message: 'fixture credential mismatch' } }, { status: 401 });
    const request = JSON.parse(String(init?.body));
    const input = typeof request.input === 'string' ? request.input : JSON.stringify(request.input);
    stats.kinds.push(request.stream ? 'stream' : 'ordinary'); onUpdate?.();
    const failures: [string, number][] = [['fail-auth',401],['fail-permission',403],['fail-balance',402],['fail-limit',429],['fail-timeout',408]];
    const failure = failures.find(([marker]) => input.includes(marker));
    if (failure) return Response.json({ error: { message: key } }, { status: failure[1], headers: failure[1] === 429 ? { 'retry-after-ms': '5000' } : undefined });
    if (input.includes('fail-network')) throw new Error(key);
    const usage = { input_tokens: 12, output_tokens: 16, total_tokens: 28, input_tokens_details: { cached_tokens: 2, cache_write_tokens: 0 }, output_tokens_details: { reasoning_tokens: 4 } };
    let output: unknown[];
    let text = JSON.stringify({ region: `${provider} fixture`, amountCents: 47001, source: `fixture-${key}` });
    if (request.tools?.length) {
      text = '';
      output = [{ type: 'reasoning', id: 'r_fixture', summary: [], encrypted_content: 'opaque-fixture', ...(provider === 'deepseek' ? { content: [{ type: 'reasoning_text', text: '先取工具回执。' }] } : {}), status: 'completed' }, { type: 'function_call', id: 'f_fixture', call_id: 'call_fixture', name: 'lookup', arguments: '{}', status: 'completed' }];
    } else if (Array.isArray(request.input)) {
      const reasoning = request.input.find((item: { type?: string }) => item.type === 'reasoning');
      const receipt = request.input.find((item: { type?: string }) => item.type === 'function_call_output');
      if (receipt?.call_id !== 'call_fixture' || !reasoning || (provider === 'deepseek' ? reasoning.encrypted_content || !reasoning.content?.length : reasoning.encrypted_content !== 'opaque-fixture')) return Response.json({ error: { message: 'context mismatch' } }, { status: 400 });
      text = 'context paired'; output = [{ type: 'message', role: 'assistant', content: text }];
    } else output = [{ type: 'message', id: 'm_fixture', role: 'assistant', phase: 'final_answer', status: 'completed', content: [{ type: 'output_text', text, annotations: [] }] }];
    if (input.includes('fail-format')) output = [{ type: 'unknown-output' }];
    const response = { status: 'completed', output, usage, debug: key };
    if (!request.stream) return Response.json(response);
    const encoder = new TextEncoder();
    const split = text.includes(key) ? text.indexOf(key) + Math.floor(key.length / 2) : Math.ceil(text.length / 2);
    return new Response(new ReadableStream<Uint8Array>({
      start(sink) {
        let closed = false;
        const send = (event: unknown) => sink.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        const abort = () => { if (closed) return; closed = true; clearTimeout(timer); stats.aborted++; onUpdate?.(); sink.error(new DOMException('Stopped', 'AbortError')); };
        if (text) send({ type: 'response.output_text.delta', delta: text.slice(0, split) });
        const timer = input.includes('hold') ? undefined : setTimeout(() => {
          if (closed) return;
          closed = true; init?.signal?.removeEventListener('abort', abort);
          if (!input.includes('fail-cut')) { if (text) send({ type: 'response.output_text.delta', delta: text.slice(split) }); send({ type: 'response.completed', response }); }
          sink.close();
        }, 120);
        init?.signal?.addEventListener('abort', abort, { once: true });
      },
    }), { headers: { 'content-type': 'text/event-stream' } });
  };
  return { transport, stats };
}
