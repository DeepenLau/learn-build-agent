// Headless Chrome smoke verifier for narrow viewports (320 / 390 / 768 px),
// zero console/network errors, cursor:pointer on clickable controls, and no stray CJK on en/ko/es routes.
//
// Usage:
//   pnpm smoke:ui -- /zh-CN/courses/agent-harness /en/learn/agent-harness/load-skill
//   pnpm smoke:ui -- --base-url http://127.0.0.1:4000 --widths 320,390,768 /zh-CN /en
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const DEFAULT_WIDTHS = [320, 390, 768, 1024, 1280, 1440];
const DEFAULT_ROUTES = [
  '/zh-CN',
  '/en',
  '/zh-CN/courses/agent-harness',
  '/en/courses/agent-harness',
  '/zh-CN/glossary',
  '/en/glossary',
];
const NO_CJK_LOCALE_RE = /^\/(en|ko|es)(\/|$)/;

function parseArgs(argv) {
  let baseUrl = null;
  let widths = DEFAULT_WIDTHS;
  let checkCjk = true;
  const routes = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--base-url') {
      baseUrl = argv[++i];
    } else if (arg === '--widths') {
      widths = argv[++i].split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
    } else if (arg === '--skip-cjk') {
      checkCjk = false;
    } else if (arg.startsWith('/')) {
      routes.push(arg);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { baseUrl, widths, checkCjk, routes: routes.length ? routes : DEFAULT_ROUTES };
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  throw new Error('Chrome/Chromium not found. Set CHROME_PATH to a Chromium executable.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

async function waitForHttp(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry until ready
    }
    await delay(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function startNextServer() {
  if (!existsSync('.next/BUILD_ID')) {
    throw new Error('Missing .next build output. Run `pnpm build` first or pass `--base-url`.');
  }
  const port = await getFreePort();
  const nextBin = join(process.cwd(), 'node_modules/.bin/next');
  const child = spawn(nextBin, ['start', '-H', '127.0.0.1', '-p', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  const killGroup = (sig) => {
    try { process.kill(-child.pid, sig); } catch {
      try { child.kill(sig); } catch { /* ignore */ }
    }
  };
  try {
    await waitForHttp(`http://127.0.0.1:${port}/zh-CN`, 25_000);
  } catch (err) {
    killGroup('SIGTERM');
    throw new Error(`${err.message}\n${stderr}`);
  }
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    stop: async () => {
      if (child.exitCode === null) {
        killGroup('SIGTERM');
        await Promise.race([
          new Promise((resolve) => child.once('exit', resolve)),
          delay(2000).then(() => { if (child.exitCode === null) killGroup('SIGKILL'); }),
        ]);
      }
    },
  };
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const slot = this.pending.get(msg.id);
        if (!slot) return;
        this.pending.delete(msg.id);
        if (msg.error) slot.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else slot.resolve(msg.result);
      } else if (msg.method) {
        for (const fn of this.listeners.get(msg.method) ?? []) fn(msg.params);
      }
    });
  }

  on(method, fn) {
    const list = this.listeners.get(method) ?? [];
    list.push(fn);
    this.listeners.set(method, list);
  }

  once(method, fn) {
    const wrapper = (params) => {
      const list = this.listeners.get(method);
      if (list) this.listeners.set(method, list.filter((f) => f !== wrapper));
      fn(params);
    };
    this.on(method, wrapper);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

async function launchChrome() {
  const chromeBin = findChrome();
  const port = await getFreePort();
  const userDataDir = mkdtempSync(join(tmpdir(), 'agent-lab-smoke-'));
  const child = spawn(
    chromeBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  await waitForHttp(`http://127.0.0.1:${port}/json/version`, 15_000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!pageTarget) {
    child.kill('SIGTERM');
    rmSync(userDataDir, { recursive: true, force: true });
    throw new Error('Could not find Chrome page target');
  }
  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.ready;
  return {
    cdp,
    stop: async () => {
      try { cdp.close(); } catch { /* ignore */ }
      if (child.exitCode === null && !child.killed) {
        child.kill('SIGTERM');
        await Promise.race([
          new Promise((resolve) => child.once('exit', resolve)),
          delay(2000).then(() => { if (child.exitCode === null) child.kill('SIGKILL'); }),
        ]);
      }
      try {
        rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch {
        // best-effort temp dir cleanup
      }
    },
  };
}

const AUDIT_EXPR = `(() => {
  const scrollWidth = document.documentElement.scrollWidth;
  const innerWidth = window.innerWidth;
  const overflow = scrollWidth > innerWidth + 1;
  const offenders = [];
  if (overflow) {
    for (const el of document.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > innerWidth + 1) {
        const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '';
        offenders.push(el.tagName.toLowerCase() + (cls ? '.' + cls : '') + '(' + Math.round(r.right) + 'px)');
        if (offenders.length >= 5) break;
      }
    }
  }
  const badCursors = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="tab"], summary')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
    if (style.cursor !== 'pointer') {
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24);
      badCursors.push(el.tagName.toLowerCase() + '[' + label + '](' + style.cursor + ')');
      if (badCursors.length >= 5) break;
    }
  }
  // Collect visible text outside code editors & locale switcher options for no-CJK verification
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const cjkSamples = [];
  const localeLabels = new Set(['简体中文', '繁體中文', '中文', '日本語', '한국어']);
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.nodeValue || '').trim();
    if (!text || !/[\\u4e00-\\u9fff]/.test(text)) continue;
    if (localeLabels.has(text)) continue;
    const parent = node.parentElement;
    if (!parent) continue;
    if (parent.closest('script, style, noscript, option, [data-locale-option]')) continue;
    const r = parent.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    cjkSamples.push(text.slice(0, 40));
    if (cjkSamples.length >= 5) break;
  }
  // Check for vertical section overlap (fixed-height section content colliding with the next section's content)
  const sectionOverlaps = [];
  const mainSections = [...document.querySelectorAll('main > section')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const contentBounds = (sec) => {
    const wrap = sec.querySelector(':scope > .wrap, :scope > .container') ?? sec;
    let top = Infinity;
    let bottom = -Infinity;
    for (const child of wrap.children) {
      const cr = child.getBoundingClientRect();
      if (cr.width === 0 && cr.height === 0) continue;
      top = Math.min(top, cr.top);
      bottom = Math.max(bottom, cr.bottom);
    }
    const sr = sec.getBoundingClientRect();
    return {
      top: Number.isFinite(top) ? top : sr.top,
      bottom: Number.isFinite(bottom) ? bottom : sr.bottom,
      secBottom: sr.bottom,
      secTop: sr.top,
    };
  };
  for (let i = 0; i + 1 < mainSections.length; i++) {
    const curr = contentBounds(mainSections[i]);
    const next = contentBounds(mainSections[i + 1]);
    if (curr.secBottom > next.secTop + 2 || curr.bottom > next.top + 2) {
      const px = Math.round(Math.max(curr.secBottom - next.secTop, curr.bottom - next.top));
      sectionOverlaps.push(
        (mainSections[i].id || 'section#' + i) + ' overlaps ' + (mainSections[i + 1].id || 'section#' + (i + 1)) + ' by ' + px + 'px',
      );
    }
  }
  // Check desktop nav links vs logo / actions overlap
  const navOverlaps = [];
  const navLinks = document.querySelector('.nav__links');
  const navActions = document.querySelector('.nav__actions');
  const navLogo = document.querySelector('.nav__logo');
  if (navLinks && navActions) {
    const linksStyle = getComputedStyle(navLinks);
    const actionsStyle = getComputedStyle(navActions);
    if (linksStyle.display !== 'none' && actionsStyle.display !== 'none') {
      const items = [...navLinks.querySelectorAll(':scope > .nav__item > .nav__link')];
      const firstItem = items[0]?.getBoundingClientRect();
      const lastItem = items[items.length - 1]?.getBoundingClientRect();
      const actionsRect = navActions.getBoundingClientRect();
      if (lastItem && lastItem.right > actionsRect.left + 1) {
        navOverlaps.push('nav__links overlaps nav__actions by ' + Math.round(lastItem.right - actionsRect.left) + 'px');
      }
      if (navLogo && firstItem) {
        const logoRect = navLogo.getBoundingClientRect();
        if (logoRect.right > firstItem.left + 1) {
          navOverlaps.push('nav__logo overlaps nav__links by ' + Math.round(logoRect.right - firstItem.left) + 'px');
        }
      }
    }
  }
  return { scrollWidth, innerWidth, overflow, offenders, badCursors, cjkSamples, sectionOverlaps, navOverlaps };
})()`;

async function run() {
  const { baseUrl: givenUrl, widths, checkCjk, routes } = parseArgs(process.argv.slice(2));
  const server = givenUrl ? null : await startNextServer();
  const baseUrl = (givenUrl ?? server.baseUrl).replace(/\/$/, '');
  const chrome = await launchChrome();

  const failures = [];
  try {
    const { cdp } = chrome;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    let consoleErrors = [];
    let httpErrors = [];
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const text = (p.args ?? []).map((a) => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Uncaught exception');
    });
    cdp.on('Network.responseReceived', (p) => {
      if (p.response?.status >= 400) {
        httpErrors.push(`${p.response.status} ${p.response.url}`);
      }
    });

    for (const route of routes) {
      const expectNoCjk = checkCjk && NO_CJK_LOCALE_RE.test(route);
      for (const width of widths) {
        consoleErrors = [];
        httpErrors = [];
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width,
          height: 900,
          deviceScaleFactor: 1,
          mobile: width <= 480,
        });
        const loaded = new Promise((resolve) => {
          cdp.once('Page.loadEventFired', () => resolve());
        });
        await cdp.send('Page.navigate', { url: `${baseUrl}${route}` });
        await Promise.race([loaded, delay(10_000)]);
        await delay(350);

        const evalRes = await cdp.send('Runtime.evaluate', { expression: AUDIT_EXPR, returnByValue: true });
        const data = evalRes.result?.value;
        const issues = [];
        if (httpErrors.length) issues.push(`HTTP>=400: ${httpErrors.slice(0, 3).join('; ')}`);
        if (consoleErrors.length) issues.push(`console/pageerror: ${consoleErrors.slice(0, 3).join('; ')}`);
        if (!data) {
          issues.push('audit returned empty result');
        } else {
          if (data.overflow) {
            issues.push(`horizontal overflow ${data.scrollWidth}px > ${data.innerWidth}px (${data.offenders.join(', ')})`);
          }
          if (data.badCursors.length) {
            issues.push(`missing cursor:pointer: ${data.badCursors.join(', ')}`);
          }
          if (expectNoCjk && data.cjkSamples.length) {
            issues.push(`unexpected CJK on ${route}: ${data.cjkSamples.join(' | ')}`);
          }
          if (data.sectionOverlaps?.length) {
            issues.push(`section overlap: ${data.sectionOverlaps.join(', ')}`);
          }
          if (data.navOverlaps?.length) {
            issues.push(`nav overlap: ${data.navOverlaps.join(', ')}`);
          }
        }

        const status = issues.length ? 'FAIL' : 'PASS';
        console.log(`[${status}] ${route} @ ${width}px${issues.length ? ` — ${issues.join(' ; ')}` : ''}`);
        if (issues.length) failures.push({ route, width, issues });
      }
    }
  } finally {
    try { await chrome.stop(); } finally {
      if (server) await server.stop();
    }
  }

  if (failures.length) {
    console.error(`\nsmoke:ui failed on ${failures.length} check(s).`);
    process.exitCode = 1;
  } else {
    console.log(`\nsmoke:ui passed (${routes.length} routes x ${widths.length} widths).`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
