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
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import { getModelList, getRealModelConfig, getRealModelPrefs, getSavedRealModelConfig, isKeyRemembered, rememberModelList, setRealModelConfig, setRealModelEnabled, subscribeRealModelConfig } from '@/lib/lessons/model-settings';
import { BASE_URL_PRESETS, DEFAULT_BASE_URL, REAL_CALL_CAP, resolveEndpoint, testConnection } from '@/lib/lessons/real-model';

// 设置存在浏览器存储里，服务端渲染时一律当作没开启
export const useRealModelConfig = () => useSyncExternalStore(subscribeRealModelConfig, getRealModelConfig, () => null);
const useSavedRealModelConfig = () => useSyncExternalStore(subscribeRealModelConfig, getSavedRealModelConfig, () => null);

/**
 * 顶栏上的「真实模型」开关和设置按钮。
 */
export function RealModelButton() {
  const { messages, t } = useI18n();
  const rm = messages.realModel;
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

  const edit = (apply: () => void) => { apply(); setError(''); setTested(null); };
  const editBaseURL = (next: string) => edit(() => { setBaseURL(next); setModels(getModelList(next || DEFAULT_BASE_URL)); });

  const test = async () => {
    setError('');
    setTesting(true);
    const result = await testConnection({ baseURL, apiKey }, fetch, 15_000, rm);
    setTested(result);
    setTesting(false);
    if (result.models?.length) {
      const list = [...result.models].sort();
      rememberModelList(baseURL || DEFAULT_BASE_URL, list);
      setModels(list);
      if (!list.includes(model.trim())) setModel(list[0]);
    }
  };

  const save = () => {
    const endpoint = resolveEndpoint(baseURL, rm);
    if ('error' in endpoint) { setError(endpoint.error); return; }
    if (!apiKey.trim()) { setError(rm.errNoApiKey); return; }
    if (!model.trim()) { setError(rm.errNoModel); return; }
    setRealModelConfig({ baseURL: baseURL.trim() || DEFAULT_BASE_URL, apiKey, model }, { remember });
    setOpen(false);
  };

  const openDialog = (next: boolean) => {
    if (next) {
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
      <div className={cn('flex h-7 items-center rounded-md border ps-2', on ? 'border-primary/40 bg-primary/5' : 'border-border')}>
        <Label className="gap-1.5 text-[0.8rem] font-medium" title={on ? rm.switchTitleOn : rm.switchTitleOff}>
          <Switch size="sm" checked={on} onCheckedChange={toggle} />
          <span className="max-sm:sr-only">{rm.label}</span>
        </Label>
        <DialogTrigger render={<Button variant="ghost" size="icon-xs" className="mx-0.5" aria-label={rm.settingsAria} title={rm.settingsAria} />}>
          <KeyRoundIcon />
        </DialogTrigger>
      </div>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{rm.dialogTitle}</DialogTitle>
          <DialogDescription>{rm.dialogDesc}</DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1.5 ps-5 text-[13px] leading-relaxed text-muted-foreground">
          <li><b className="font-medium text-foreground">{rm.tipTempKeyBold}</b>{rm.tipTempKeyRest}</li>
          <li>{rm.tipResponses}</li>
          <li>{t(rm.tipModelSwap, { model: 'model', baseURL: 'baseURL', apiKey: 'apiKey', cap: REAL_CALL_CAP })}</li>
        </ul>
        <form id="real-model-settings" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="grid gap-1.5">
            <div className="flex items-center gap-1.5">
              <Label htmlFor="real-model-base-url" className="me-auto">{rm.baseUrlLabel}</Label>
              {BASE_URL_PRESETS.map((p) => (
                <Button key={p.label} type="button" variant="outline" size="xs" onClick={() => { editBaseURL(p.baseURL); setModel(p.model); }}>{p.label}</Button>
              ))}
            </div>
            <Input
              id="real-model-base-url"
              type="url"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={DEFAULT_BASE_URL}
              value={baseURL}
              onChange={(e) => editBaseURL(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="real-model-api-key">{rm.apiKeyLabel}</Label>
            <Input
              id="real-model-api-key"
              type="password"
              dir="ltr"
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
                <span>{rm.rememberKey}</span>
                <span className="text-[12.5px] text-muted-foreground">{rm.rememberKeyHint}</span>
              </span>
            </Label>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="real-model-name">{rm.modelLabel}</Label>
            {models.length > 0 ? (
              <Combobox items={models} value={model || null} onValueChange={(next: string | null) => { if (next) { setModel(next); setError(''); } }}>
                <ComboboxInput id="real-model-name" className="w-full" placeholder={rm.searchModelPlaceholder} spellCheck={false} />
                <ComboboxContent>
                  <ComboboxEmpty>{rm.noMatchingModel}</ComboboxEmpty>
                  <ComboboxList>
                    {(item: string) => <ComboboxItem key={item} value={item} className="font-mono text-[12.5px]">{item}</ComboboxItem>}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            ) : (
              <Input
                id="real-model-name"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder={rm.modelInputPlaceholder}
                value={model}
                onChange={(e) => { setModel(e.target.value); setError(''); }}
              />
            )}
          </div>
          {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
          {tested && <TestResult result={tested} />}
        </form>
        <DialogFooter>
          {config && <Button variant="ghost" className="sm:me-auto" onClick={() => { setRealModelConfig(null); setOpen(false); }}>{rm.deleteKey}</Button>}
          <Button type="button" variant="outline" disabled={testing} onClick={test}>
            {testing ? <LoaderCircleIcon className="animate-spin" /> : <PlugZapIcon />}{rm.testConnection}
          </Button>
          <Button type="submit" form="real-model-settings">{rm.save}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TestResult({ result }: { result: Awaited<ReturnType<typeof testConnection>> }) {
  const { messages, t } = useI18n();
  const rm = messages.realModel;
  const count = result.models?.length ?? 0;
  return (
    <div role="status" className={cn('flex gap-2 rounded-lg border px-3 py-2 text-[13px] leading-relaxed', result.ok ? 'border-role-agent/30 bg-role-agent/5' : 'border-destructive/30 bg-destructive/5')}>
      {result.ok ? <CircleCheckIcon className="mt-0.5 size-4 flex-none text-role-agent" /> : <CircleXIcon className="mt-0.5 size-4 flex-none text-destructive" />}
      <div className="min-w-0 break-words">
        <p>{result.message}{count > 0 && ` ${t(rm.foundModels, { count })}`}</p>
        {result.ok && <p className="mt-1 text-muted-foreground">{rm.testOnlyChecksAuth}</p>}
      </div>
    </div>
  );
}
