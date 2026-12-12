'use client';

import { useState, useSyncExternalStore } from 'react';
import { CircleCheckIcon, CircleXIcon, KeyRoundIcon, LoaderCircleIcon, PlugZapIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { getModelList, getRealModelConfig, getRealModelPrefs, getSavedRealModelConfig, isKeyRemembered, rememberModelList, setRealModelConfig, setRealModelEnabled, subscribeRealModelConfig } from '@/lib/lessons/model-settings';
import { BASE_URL_PRESETS, DEFAULT_BASE_URL, REAL_CALL_CAP, resolveEndpoint, testConnection } from '@/lib/lessons/real-model';

// 设置存在浏览器存储里，服务端渲染时一律当作没开启
export const useRealModelConfig = () => useSyncExternalStore(subscribeRealModelConfig, getRealModelConfig, () => null);
const useSavedRealModelConfig = () => useSyncExternalStore(subscribeRealModelConfig, getSavedRealModelConfig, () => null);

const code = 'font-mono text-[12px]';

/**
 * 顶栏上的「真实模型」开关和设置按钮。开关打开时，每一课的「运行」都请求真实模型（起点代码除外）；关掉就回到模拟模型，保存的 Key 留着。
 * 还没保存过设置就打开开关，先弹出设置对话框，保存后开关才算打开。
 */
export function RealModelButton() {
  const on = !!useRealModelConfig();
  const config = useSavedRealModelConfig();
  const [open, setOpen] = useState(false);
  const [baseURL, setBaseURL] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [testing, setTesting] = useState(false);
  const [tested, setTested] = useState<Awaited<ReturnType<typeof testConnection>> | null>(null);
  const [models, setModels] = useState<string[]>([]);

  // 改了地址或 Key，之前的报错和测试结果就不算数了
  const edit = (apply: () => void) => { apply(); setError(''); setTested(null); };
  const editBaseURL = (next: string) => edit(() => { setBaseURL(next); setModels(getModelList(next || DEFAULT_BASE_URL)); });

  const test = async () => {
    setError('');
    setTesting(true);
    const result = await testConnection({ baseURL, apiKey });
    setTested(result);
    setTesting(false);
    if (result.models?.length) {
      const list = [...result.models].sort();
      rememberModelList(baseURL || DEFAULT_BASE_URL, list);
      setModels(list);
      // 还没选模型，或者填的模型这个服务没有，就先选上列表里的第一个
      if (!list.includes(model.trim())) setModel(list[0]);
    }
  };

  const save = () => {
    const endpoint = resolveEndpoint(baseURL);
    if ('error' in endpoint) { setError(endpoint.error); return; }
    if (!apiKey.trim()) { setError('请填写 API Key。'); return; }
    if (!model.trim()) { setError('请填写模型名，可以先「测试连接」再从可用的模型里选。'); return; }
    setRealModelConfig({ baseURL: baseURL.trim() || DEFAULT_BASE_URL, apiKey, model }, { remember });
    setOpen(false);
  };

  const openDialog = (next: boolean) => {
    if (next) {
      // 删过 Key 时带出上次保存的服务地址和模型名，只要重新填 Key
      const last = config ?? { ...getRealModelPrefs(), apiKey: '' };
      setBaseURL(last.baseURL); setApiKey(last.apiKey); setModel(last.model); setRemember(!!config && isKeyRemembered()); setModels(getModelList(last.baseURL || DEFAULT_BASE_URL)); setError(''); setTested(null);
    }
    setOpen(next);
  };
  const toggle = (next: boolean) => {
    if (next && !config) openDialog(true);
    else setRealModelEnabled(next);
  };

  return (
    <Dialog open={open} onOpenChange={openDialog}>
      <div className={cn('flex h-7 items-center rounded-md border pl-2', on ? 'border-primary/40 bg-primary/5' : 'border-border')}>
        <Label className="gap-1.5 text-[0.8rem] font-medium" title={on ? '「运行」请求真实模型，点一下改回模拟模型' : '「运行」用模拟模型，点一下改用真实模型'}>
          <Switch size="sm" checked={on} onCheckedChange={toggle} />
          <span className="max-sm:sr-only">真实模型</span>
        </Label>
        <DialogTrigger render={<Button variant="ghost" size="icon-xs" className="mx-0.5" aria-label="真实模型设置" title="真实模型设置" />}>
          <KeyRoundIcon />
        </DialogTrigger>
      </div>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>用真实模型运行</DialogTitle>
          <DialogDescription>
            保存后顶栏的开关会打开，每一课的「运行」都改为请求这个模型。关掉开关就回到模拟模型，Key 不会删。「提交」的检查和「运行起点代码」一直用模拟模型：起点代码要演示的问题，真实模型常常会自己绕过去。想看真实模型怎么处理，可以在运行结果里再跑一次。
          </DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-muted-foreground">
          <li><b className="font-medium text-foreground">建议用单独的临时 Key</b>，设好额度上限，练完删除。</li>
          <li>服务要兼容 OpenAI 的 Responses 接口，并允许浏览器直接请求。请求从你的浏览器直接发出，不经过本站服务器。</li>
          <li>代码里的 <code className={code}>model</code> 会自动换成这里的模型名，<code className={code}>baseURL</code> 和 <code className={code}>apiKey</code> 不用改。每次运行一般最多请求 {REAL_CALL_CAP} 次，步骤多的课会多给一些。</li>
        </ul>
        <form id="real-model-settings" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="grid gap-1.5">
            <div className="flex items-center gap-1.5">
              <Label htmlFor="real-model-base-url" className="mr-auto">服务地址（baseURL）</Label>
              {BASE_URL_PRESETS.map((p) => (
                <Button key={p.label} type="button" variant="outline" size="xs" onClick={() => { editBaseURL(p.baseURL); setModel(p.model); }}>{p.label}</Button>
              ))}
            </div>
            <Input
              id="real-model-base-url"
              type="url"
              autoComplete="off"
              spellCheck={false}
              placeholder={DEFAULT_BASE_URL}
              value={baseURL}
              onChange={(e) => editBaseURL(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="real-model-api-key">API Key</Label>
            <Input
              id="real-model-api-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-1p-ignore
              data-lpignore="true"
              placeholder="sk-..."
              value={apiKey}
              onChange={(e) => edit(() => setApiKey(e.target.value))}
            />
            <Label className="mt-0.5 items-start gap-2 leading-snug font-normal">
              <Checkbox className="mt-0.5" checked={remember} onCheckedChange={(checked) => setRemember(checked)} />
              <span className="grid gap-0.5">
                <span>在这台电脑上记住 Key</span>
                <span className="text-[12.5px] text-muted-foreground">不勾的话，关掉标签页 Key 就清除。公用电脑上不要勾。</span>
              </span>
            </Label>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="real-model-name">模型（model）</Label>
            {models.length > 0 ? (
              <Combobox items={models} value={model || null} onValueChange={(next: string | null) => { if (next) { setModel(next); setError(''); } }}>
                <ComboboxInput id="real-model-name" className="w-full" placeholder="搜索模型名" spellCheck={false} />
                <ComboboxContent>
                  <ComboboxEmpty>没有匹配的模型</ComboboxEmpty>
                  <ComboboxList>
                    {(item: string) => <ComboboxItem key={item} value={item} className="font-mono text-[12.5px]">{item}</ComboboxItem>}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            ) : (
              <Input
                id="real-model-name"
                autoComplete="off"
                spellCheck={false}
                placeholder="点「测试连接」获取可选的模型，也可以直接填"
                value={model}
                onChange={(e) => { setModel(e.target.value); setError(''); }}
              />
            )}
          </div>
          {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
          {tested && <TestResult result={tested} />}
        </form>
        <DialogFooter>
          {config && <Button variant="ghost" className="sm:mr-auto" onClick={() => { setRealModelConfig(null); setOpen(false); }}>删除 Key</Button>}
          <Button type="button" variant="outline" disabled={testing} onClick={test}>
            {testing ? <LoaderCircleIcon className="animate-spin" /> : <PlugZapIcon />}测试连接
          </Button>
          <Button type="submit" form="real-model-settings">保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 测试连接的结果。拿到的模型列表放进上面的「模型」下拉框。 */
function TestResult({ result }: { result: Awaited<ReturnType<typeof testConnection>> }) {
  const count = result.models?.length ?? 0;
  return (
    <div role="status" className={cn('flex gap-2 rounded-lg border px-3 py-2 text-[13px] leading-relaxed', result.ok ? 'border-role-agent/30 bg-role-agent/5' : 'border-destructive/30 bg-destructive/5')}>
      {result.ok ? <CircleCheckIcon className="mt-0.5 size-4 flex-none text-role-agent" /> : <CircleXIcon className="mt-0.5 size-4 flex-none text-destructive" />}
      <div className="min-w-0 break-words">
        <p>{result.message}{count > 0 && `找到 ${count} 个模型，可以在「模型」下拉框里选。`}</p>
        {result.ok && <p className="mt-1 text-muted-foreground">这一步只检查地址和 Key，服务支不支持 Responses 接口，运行后才知道。</p>}
      </div>
    </div>
  );
}
