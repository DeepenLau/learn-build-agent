import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import { compileLesson } from '../src/lib/lessons/compile';
import { runLesson, type RunOutcome } from '../src/lib/lessons/runner';

/** 在 coding agent 课的沙箱里依次运行几条命令，返回每条的 { output, exitCode }。 */
async function shell(commands: string[]) {
  const compiled = compileLesson(`async function main() { const all = []; for (const c of ${JSON.stringify(commands)}) all.push(await runCommand(c)); console.log(JSON.stringify(all)); }`);
  if (!compiled.ok) throw new Error(compiled.message);
  const out = await runLesson({ mode: 'run', js: compiled.js, exports: ['main'], provides: ['runCommand'], course: 'coding-agent', timeMs: 5000, virtualClock: true });
  assert.equal(out.mode, 'run');
  const run = out as Extract<RunOutcome, { mode: 'run' }>;
  assert.equal(run.error, null);
  return JSON.parse(run.logs.map((l) => l.t).join('')) as { output: string; exitCode: number }[];
}

describe('coding-shell', { concurrency: true }, () => {

test('模拟 shell 认识真实模型常写的命令：&&、;、||、管道、cd、重定向和环境变量', async () => {
  const [chain, cdCat, semi, pipe, cdLs, fallback, find, unknown] = await shell([
    'pwd && ls',
    'cd /workspace/shop && cat package.json | head -2',
    'echo "PWD=$PWD"; node --version',
    'npm test 2>&1 | grep ✖ | wc -l',
    'cd test && ls',
    'cd nope && echo 不会执行 || echo 换个办法',
    'find . -name "*.test.js"',
    'foo --bar',
  ]);
  assert.ok(chain.output.startsWith('/workspace/shop\n') && chain.output.includes('package.json'), chain.output);
  assert.equal(cdCat.output, '{\n  "name": "shop",\n');
  assert.equal(semi.output, 'PWD=/workspace/shop\nv22.11.0\n');
  assert.equal(pipe.output, '4\n');
  assert.equal(cdLs.output, 'cart.test.js\nprice.test.js\nslug.test.js\n');
  assert.ok(fallback.output.includes('No such file or directory') && fallback.output.includes('换个办法') && !fallback.output.includes('不会执行'), fallback.output);
  assert.equal(find.output, './test/cart.test.js\n./test/price.test.js\n./test/slug.test.js\n');
  assert.equal(unknown.exitCode, 127);
  assert.match(unknown.output, /模拟 shell 只认识常用命令/);
});

test('模拟 shell 支持重定向到文件、printf、test 和 $?', async () => {
  const [write, missing, printf, testCmd, status] = await shell([
    'ls test > out.txt; cat out.txt',
    'ls > /nope/out.txt',
    "printf 'A\\nB\\n'",
    'test -d /nope || echo 没有 nope; [ -f package.json ] && echo 有 package.json',
    'ls nope; echo "exit=$?"',
  ]);
  assert.equal(write.output, 'cart.test.js\nprice.test.js\nslug.test.js\n');
  assert.equal(missing.exitCode, 1);
  assert.equal(printf.output, 'A\nB\n');
  assert.equal(testCmd.output, '没有 nope\n有 package.json\n');
  assert.ok(status.output.endsWith('exit=2\n'), status.output);
});

test('每次调用都从项目目录开始，上一条命令里的 cd 不带到下一条', async () => {
  const [, after] = await shell(['cd test', 'pwd']);
  assert.equal(after.output, '/workspace/shop\n');
});

test('构建日志里提到的文件项目里都有，coupon.js 第 12 行正是多出来的 }', async () => {
  const [build, coupon, lsMany, catN] = await shell(['npm run build', 'cat src/legacy/coupon.js', 'ls src test', 'cat -n scripts/build.js']);
  assert.equal(build.exitCode, 1);
  for (const file of new Set(build.output.match(/src\/[\w/]+\.js/g))) {
    const [r] = await shell([`cat ${file}`]);
    assert.equal(r.exitCode, 0, `构建日志提到了 ${file}，项目里却没有`);
  }
  assert.ok(/检查语法  \(\d+ms\)\nERROR 打包失败：src\/legacy\/coupon\.js 第 12 行/.test(build.output), build.output.slice(-200));
  assert.equal(coupon.output.split('\n')[11], '  }');
  assert.ok(lsMany.output.startsWith('src:\n') && lsMany.output.includes('\ntest:\n'), lsMany.output);
  assert.match(catN.output, /^ {5}1\t\/\/ 逐个检查/);
});

test('模拟 shell 有 /tmp，支持 mkdir、touch、cp、mv、git -C 和 git log', async () => {
  const [tmp, copy, move, git] = await shell([
    'printf x > /tmp/t.txt && cat /tmp/t.txt',
    'mkdir -p backup && cp src/legacy/coupon.js backup/ && ls backup',
    'touch a.txt && mv a.txt b.txt && ls b.txt a.txt',
    'git -C . status --short; git log --oneline -3',
  ]);
  assert.equal(tmp.output, 'x');
  assert.equal(copy.output, 'coupon.js\n');
  assert.ok(move.output.startsWith('b.txt\n') && move.output.includes("cannot access 'a.txt'"), move.output);
  assert.match(git.output, /^\?\? [\s\S]*\n3f2a1c9 修好购物车总价\n[\s\S]*初始化 shop 项目/);
});

test('模拟 shell 认识推送前常用的 git 查询，推送后状态跟上远端', async () => {
  const [top, short, remote, fetch, push, again, after] = await shell([
    'cd "$(git rev-parse --show-toplevel)" && pwd',
    'echo x >> README.md; git status -sb',
    'git remote -v',
    'git fetch origin',
    'git push',
    'git push',
    'git status',
  ]);
  assert.equal(top.output, '/workspace/shop\n');
  assert.equal(short.output, '## main...origin/main [ahead 2]\n M README.md\n');
  assert.match(remote.output, /^origin\tgit@github\.com:example\/shop\.git \(fetch\)\n/);
  assert.deepEqual([fetch.output, fetch.exitCode], ['', 0]);
  assert.match(push.output, /main -> main/);
  assert.equal(again.output, 'Everything up-to-date\n');
  assert.match(after.output, /与上游分支 'origin\/main' 一致/);
});

test('timeout 命令到点停下 dev server，grep 支持 \\| 和 -E 的任选其一以及 -l', async () => {
  const [stopped, direct, quick, alt, ext, names] = await shell([
    'timeout 0.2 npm run dev 2>&1 | head -30',
    'timeout 0.2s node server.js',
    'timeout 5 echo 很快',
    'grep -rl "listen\\|createServer" --include=*.js .',
    'grep -E "slugify|cartTotal" src/slug.js',
    'grep -rl formatPrice src',
  ]);
  // 管道的退出码跟最后一条命令（head）走，和 bash 一样
  assert.equal(stopped.exitCode, 0);
  assert.match(stopped.output, /localhost:3000/);
  assert.equal(direct.exitCode, 124);
  assert.match(direct.output, /localhost:3000/);
  assert.deepEqual(quick, { output: '很快\n', exitCode: 0 });
  assert.equal(alt.output, 'server.js\n');
  assert.match(ext.output, /slugify/);
  assert.ok(names.output.split('\n').includes('src/price.js') && !names.output.includes(':'), names.output);
});

test('dev server 可以放到后台：& 和 (… &) 不阻塞，sleep 不吞掉后面的命令，ps、curl、kill 能用', async () => {
  const [bg, check, ps, curl, kill, after, missing] = await shell([
    '(npm run dev > logs/dev.log 2>&1 &) ; sleep 0.1; cat logs/dev.log',
    'nohup node server.js &> /tmp/s.log & echo started',
    'ps aux | grep "server.js" | grep -v grep',
    'curl -s http://localhost:3000',
    'pkill -f server.js',
    'curl -s http://localhost:3000',
    'cat logs/nope.log',
  ]);
  assert.match(bg.output, /服务已启动：http:\/\/localhost:3000/);
  assert.equal(bg.exitCode, 0);
  assert.equal(check.output, 'started\n');
  assert.match(ps.output, /node server\.js/);
  assert.equal(curl.output, '今日特价：¥12.50');
  assert.equal(kill.exitCode, 0);
  assert.equal(after.exitCode, 7);
  assert.equal(missing.output, 'cat: logs/nope.log: No such file or directory\n');
});

test('$(…) 命令替换、$!、没加引号的 * 和 env', async () => {
  const [sub, bgPid, globCat, globNone, env, quoted] = await shell([
    'cd "$(pwd)" && echo "在 $(pwd)，测试有 $(ls test | wc -l) 个"',
    'cd "$(pwd)" && (nohup npm run dev > /tmp/dev.log 2>&1 & echo $! > /tmp/dev.pid); sleep 0.1; cat /tmp/dev.log; echo "=== pid: $(cat /tmp/dev.pid) ==="',
    'cat scripts/*.js | head -1',
    'ls src/*.md',
    "env | grep -i '^PORT=' || echo 没有 PORT",
    'find . -name "*.test.js" | wc -l',
  ]);
  assert.equal(sub.output, '在 /workspace/shop，测试有 3 个\n');
  assert.match(bgPid.output, /服务已启动：http:\/\/localhost:3000[\s\S]*=== pid: \d+ ===/);
  assert.equal(globCat.exitCode, 0);
  assert.ok(!globCat.output.includes('No such file'), globCat.output);
  assert.match(globNone.output, /src\/\*\.md/);
  assert.equal(env.output, '没有 PORT\n');
  assert.equal(quoted.output, '3\n');
});

test('2>/dev/null 让找不到的命令不再输出报错，|| 照常接到下一条', async () => {
  const [quiet] = await shell(['(ss -ltnp 2>/dev/null || netstat -ltnp 2>/dev/null) | grep -E ":3000|node" ; echo "--- curl ---"']);
  assert.equal(quiet.output, '--- curl ---\n');
});

test('wc 按选项计数：-c 字节、-l 行、-w 单词；find 的 -delete 不装作执行了', async () => {
  const [bytes, lines, words, plain, piped, del] = await shell([
    'wc -c package.json',
    'wc -l package.json',
    'wc -w README.md',
    'wc AGENTS.md',
    'cat package.json | wc -c',
    'find dist -delete',
  ]);
  assert.equal(bytes.output, '156 package.json\n');
  assert.equal(lines.output, '9 package.json\n');
  assert.match(words.output, /^\d+ README\.md\n$/);
  assert.match(plain.output, /^5 \d+ 212 AGENTS\.md\n$/);
  assert.equal(piped.output, '156\n');
  assert.equal(del.exitCode, 1);
  assert.match(del.output, /-delete 模拟 shell 没有实现/);
});

test('runProjectTests 支持 only 只跑指定测试文件，支持 files 在独立文件映射上运行且不改动全局 fs', async () => {
  const compiled = compileLesson('async function main() {}');
  if (!compiled.ok) throw new Error(compiled.message);
  const check = async (ctx: {
    expect: (cond: unknown, msg: string) => void;
    course: {
      read: (p: string) => string | null;
      tests: (opts?: { only?: string | string[]; files?: Record<string, string> }) => {
        pass: number;
        fail: number;
        total: number;
        output: string;
      };
    };
  }) => {
    const all = ctx.course.tests();
    ctx.expect(all.total === 7 && all.pass === 3 && all.fail === 4, `默认应跑全部 7 条测试，实际：${JSON.stringify(all)}`);

    const slugOnly = ctx.course.tests({ only: ['test/slug.test.js'] });
    ctx.expect(slugOnly.total === 2 && slugOnly.pass === 2 && slugOnly.fail === 0, `only=['test/slug.test.js'] 应只跑 2 条并全通过，实际：${JSON.stringify(slugOnly)}`);
    ctx.expect(!slugOnly.output.includes('price.test.js') && !slugOnly.output.includes('cart.test.js'), `不该跑其他测试文件：\n${slugOnly.output}`);

    const byBase = ctx.course.tests({ only: ['price.test.js'] });
    ctx.expect(byBase.total === 3 && byBase.pass === 0 && byBase.fail === 3, `only=['price.test.js'] 应只跑 price.test.js 的 3 条，实际：${JSON.stringify(byBase)}`);

    const empty = ctx.course.tests({ only: [] });
    ctx.expect(empty.total === 0 && empty.pass === 0 && empty.fail === 0, `only=[] 应跑 0 条，实际：${JSON.stringify(empty)}`);

    const origPrice = ctx.course.read('src/price.js')!;
    const fixedPrice = origPrice
      .replace('return "¥" + cents / 100;', 'return "¥" + (cents / 100).toFixed(2);')
      .replace('return "-¥" + cents / 100;', 'return "-¥" + (cents / 100).toFixed(2);');
    const overlayFiles = {
      '/workspace/shop/src/price.js': fixedPrice,
      '/workspace/shop/test/price.test.js': ctx.course.read('test/price.test.js')!,
    };
    const isolated = ctx.course.tests({ files: overlayFiles });
    ctx.expect(isolated.total === 3 && isolated.pass === 3 && isolated.fail === 0, `在独立 files 上运行应 3 条全通过，实际：${JSON.stringify(isolated)}`);
    ctx.expect(ctx.course.read('src/price.js') === origPrice, '传入 files 不应改动全局 fs 里的 src/price.js');
    const afterAll = ctx.course.tests();
    ctx.expect(afterAll.total === 7 && afterAll.pass === 3 && afterAll.fail === 4, `全局测试结果不应受影响，实际：${JSON.stringify(afterAll)}`);

    const bothFiles = {
      '/workspace/shop/src/price.js': fixedPrice,
      '/workspace/shop/test/price.test.js': ctx.course.read('test/price.test.js')!,
      '/workspace/shop/src/slug.js': ctx.course.read('src/slug.js')!,
      '/workspace/shop/test/slug.test.js': ctx.course.read('test/slug.test.js')!,
    };
    const filtered = ctx.course.tests({ files: bothFiles, only: ['/workspace/shop/test/price.test.js'] });
    ctx.expect(filtered.total === 3 && filtered.pass === 3 && filtered.fail === 0, `files 与 only 组合应只跑 price.test.js，实际：${JSON.stringify(filtered)}`);
  };

  const out = await runLesson({
    mode: 'submit',
    js: compiled.js,
    exports: ['main'],
    provides: [],
    course: 'coding-agent',
    checks: [{ label: 'runProjectTests options', src: check.toString() }],
    timeMs: 5000,
    virtualClock: true,
  });
  assert.equal(out.mode, 'submit');
  const res = (out as Extract<RunOutcome, { mode: 'submit' }>).results[0];
  assert.equal(res.ok, true, res.error?.message);
});

test('createTools(fs) 返回的六个工具只读写传入的 fs，不影响全局 fs', async () => {
  const compiled = compileLesson('async function main() {}');
  if (!compiled.ok) throw new Error(compiled.message);
  const check = async (ctx: {
    expect: (cond: unknown, msg: string) => void;
    course: {
      read: (p: string) => string | null;
      exists: (p: string) => boolean;
      tests: (opts?: { only?: string | string[] }) => { pass: number; fail: number; total: number; output: string };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      createTools: (targetFs: any) => any[];
    };
  }) => {
    const baseFiles: Record<string, string> = {
      '/workspace/shop/src/price.js': ctx.course.read('src/price.js')!,
      '/workspace/shop/test/price.test.js': ctx.course.read('test/price.test.js')!,
      '/workspace/shop/README.md': ctx.course.read('README.md')!,
    };
    const written: Record<string, string> = {};
    const deleted: Record<string, boolean> = {};
    const extraDirs: Record<string, boolean> = { '/': true, '/workspace': true, '/workspace/shop': true, '/workspace/shop/src': true, '/workspace/shop/test': true };
    const norm = (p: string) => {
      const parts: string[] = [];
      for (const s of String(p).split('/')) {
        if (!s || s === '.') continue;
        if (s === '..') parts.pop();
        else parts.push(s);
      }
      return '/' + parts.join('/');
    };
    const parentOf = (p: string) => { const i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
    const hasFile = (p: string) => !deleted[p] && (p in written || p in baseFiles);
    const getFile = (p: string) => (p in written ? written[p] : baseFiles[p]);
    const isDir = (p: string) => !!extraDirs[p];
    const overlayFs = {
      existsSync: (p: string) => { const a = norm(p); return hasFile(a) || isDir(a); },
      statSync: (p: string) => {
        const a = norm(p);
        if (!hasFile(a) && !isDir(a)) throw new Error(`ENOENT: ${p}`);
        const d = isDir(a);
        return { isDirectory: () => d, isFile: () => !d, size: d ? 0 : getFile(a).length };
      },
      readdirSync: (p: string) => {
        const a = norm(p);
        if (!isDir(a)) throw new Error(`ENOENT: ${p}`);
        const seen: Record<string, boolean> = {};
        const add = (full: string) => {
          if (full !== a && parentOf(full) === a) seen[full.slice(full.lastIndexOf('/') + 1)] = true;
        };
        Object.keys(extraDirs).forEach((d) => { if (extraDirs[d]) add(d); });
        Object.keys(baseFiles).forEach((f) => { if (hasFile(f)) add(f); });
        Object.keys(written).forEach((f) => { if (hasFile(f)) add(f); });
        return Object.keys(seen);
      },
      readFileSync: (p: string) => {
        const a = norm(p);
        if (!hasFile(a)) throw new Error(`ENOENT: ${p}`);
        return getFile(a);
      },
      mkdirSync: (p: string) => {
        let cur = norm(p);
        while (cur && !extraDirs[cur]) { extraDirs[cur] = true; if (cur === '/') break; cur = parentOf(cur); }
      },
      writeFileSync: (p: string, data: string) => {
        const a = norm(p);
        delete deleted[a];
        written[a] = String(data);
      },
      rmSync: (p: string) => {
        const a = norm(p);
        delete written[a];
        deleted[a] = true;
      },
    };

    const origPrice = ctx.course.read('src/price.js')!;
    const bound = ctx.course.createTools(overlayFs);
    ctx.expect(
      bound.map((t) => t.name).join(',') === 'ls,read,grep,write,edit,bash',
      `createTools 应返回六个基础工具，实际：${bound.map((t) => t.name).join(',')}`,
    );
    const byName: Record<string, { execute: (args: Record<string, unknown>) => unknown }> = {};
    for (const t of bound) byName[t.name] = t;

    await byName.write.execute({ path: 'src/extra.js', content: 'const OVERLAY_TOKEN = 42;\n' });
    ctx.expect(overlayFs.existsSync('/workspace/shop/src/extra.js'), 'write 应写入 overlayFs');
    ctx.expect(!ctx.course.exists('src/extra.js'), 'write 不应写入全局 fs');

    const lsOut = String(await byName.ls.execute({ path: 'src' }));
    ctx.expect(lsOut.includes('extra.js') && lsOut.includes('price.js'), `ls 应看到 overlay 里的文件，实际：${lsOut}`);

    const readOut = String(await byName.read.execute({ path: 'src/extra.js' }));
    ctx.expect(readOut.includes('OVERLAY_TOKEN = 42'), `read 应读到 overlay 里的内容，实际：${readOut}`);

    const grepOut = String(await byName.grep.execute({ pattern: 'OVERLAY_TOKEN' }));
    ctx.expect(grepOut.includes('src/extra.js:1:'), `grep 应搜到 overlay 里的内容，实际：${grepOut}`);

    await byName.edit.execute({
      path: 'src/price.js',
      edits: [
        { oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' },
        { oldText: '  return "-¥" + cents / 100;', newText: '  return "-¥" + (cents / 100).toFixed(2);' },
      ],
    });
    ctx.expect(overlayFs.readFileSync('/workspace/shop/src/price.js').includes('.toFixed(2)'), 'edit 应改写 overlayFs 里的 src/price.js');
    ctx.expect(ctx.course.read('src/price.js') === origPrice, 'edit 不应改动全局 fs 里的 src/price.js');

    const catOut = String(await byName.bash.execute({ command: 'cat src/extra.js' }));
    ctx.expect(catOut.includes('OVERLAY_TOKEN = 42'), `bash cat 应读取 overlayFs，实际：${catOut}`);

    const redirOut = String(await byName.bash.execute({ command: 'echo isolated > overlay.txt && cat overlay.txt' }));
    ctx.expect(redirOut.trim() === 'isolated', `bash 重定向应写入 overlayFs，实际：${redirOut}`);
    ctx.expect(!ctx.course.exists('overlay.txt'), 'bash 重定向不应写入全局 fs');

    const testOut = String(await byName.bash.execute({ command: 'npm test' }));
    ctx.expect(testOut.includes('ℹ pass 3') && testOut.includes('ℹ fail 0'), `bash npm test 应在 overlayFs 上全部通过，实际：\n${testOut}`);
    const globalPriceTest = ctx.course.tests({ only: ['test/price.test.js'] });
    ctx.expect(globalPriceTest.fail === 3, `全局 fs 的 price.test.js 应仍为 3 条失败，实际：${JSON.stringify(globalPriceTest)}`);
  };

  const out = await runLesson({
    mode: 'submit',
    js: compiled.js,
    exports: ['main'],
    provides: [],
    course: 'coding-agent',
    checks: [{ label: 'createTools isolation', src: check.toString() }],
    timeMs: 5000,
    virtualClock: true,
  });
  assert.equal(out.mode, 'submit');
  const res = (out as Extract<RunOutcome, { mode: 'submit' }>).results[0];
  assert.equal(res.ok, true, res.error?.message);
});

test('共享平台接受调用方传入的 cwd、t 和 kw，不硬编码 shop 路径', async () => {
  const compiled = compileLesson('async function main() {}');
  if (!compiled.ok) throw new Error(compiled.message);
  const check = async (ctx: {
    expect: (cond: unknown, msg: string) => void;
    course: { exists: (p: string) => boolean };
  }) => {
    const customText: Record<string, string> = {
      wroteFile: 'SAVED {path}',
      emptyDir: '(NONE)',
    };
    const t = (key: string, vars: Record<string, unknown> | null, fallback: string) => {
      const tpl = customText[key] || fallback;
      if (!vars) return tpl;
      return tpl.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
    };
    const kw = (key: string) => ({
      test: (s: string) => key === 'ping' && /custom-ping/.test(s),
      match: (s: string) => (key === 'ping' ? s.match(/custom-ping/) : null),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const billing = (globalThis as any).__createCodingPlatform({
      cwd: '/workspace/billing',
      t,
      kw,
      setProcessCwd: false,
      initialFiles: [
        ['/workspace/billing/src/tax.js', 'exports.tax = (n) => Math.round(n * 0.1);\n'],
        ['/workspace/billing/test/tax.test.js', 'const assert = require("node:assert");\nconst test = require("node:test");\nconst { tax } = require("../src/tax");\ntest("tax 10%", () => { assert.strictEqual(tax(100), 10); });\n'],
      ],
    });
    billing.reset();

    ctx.expect(billing.path.resolve('src/tax.js') === '/workspace/billing/src/tax.js', `path.resolve 应基于传入 cwd，实际：${billing.path.resolve('src/tax.js')}`);
    const testRes = billing.runProjectTests();
    ctx.expect(testRes.total === 1 && testRes.pass === 1 && testRes.fail === 0, `billing 测试应通过 1 条，实际：${JSON.stringify(testRes)}`);

    const pwdRes = await billing.runCommand('pwd');
    ctx.expect(pwdRes.output === '/workspace/billing\n', `pwd 应为 /workspace/billing，实际：${pwdRes.output}`);

    const remoteRes = await billing.runCommand('git remote -v');
    ctx.expect(remoteRes.output.includes('example/billing.git'), `git remote 应使用 billing 项目名，实际：${remoteRes.output}`);

    const logRes = await billing.runCommand('git log');
    ctx.expect(!logRes.output.includes('shop') && logRes.output.includes('billing'), `git log 默认文案不应硬编码 shop，实际：${logRes.output}`);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = billing.createTools(billing.fs) as any[];
    const writeTool = tools.find((x) => x.name === 'write');
    const writeRes = await writeTool.execute({ path: 'src/note.js', content: '// billing\n' });
    ctx.expect(writeRes === 'SAVED src/note.js', `工具应使用调用方传入的 t，实际：${writeRes}`);
    ctx.expect(!ctx.course.exists('src/note.js'), '写入 billing 平台不应影响 shop 平台');

    billing.checkKit.setConfirm(true);
    const approved = await billing.confirm('apply billing change?');
    ctx.expect(approved === true, 'billing.confirm 应独立受自身 confirm 状态控制');
    ctx.expect(billing.kw('ping', /nope/).test('custom-ping') === true, '平台应保留调用方传入的 kw 查找');
  };

  const out = await runLesson({
    mode: 'submit',
    js: compiled.js,
    exports: ['main'],
    provides: [],
    course: 'coding-agent',
    checks: [{ label: 'custom cwd and lookups', src: check.toString() }],
    timeMs: 5000,
    virtualClock: true,
  });
  assert.equal(out.mode, 'submit');
  const res = (out as Extract<RunOutcome, { mode: 'submit' }>).results[0];
  assert.equal(res.ok, true, res.error?.message);
});

test('不支持的 node 用法返回明确提示，不误报 command not found', async () => {
  const [evalCmd, scriptCmd, bareCmd, verCmd, testCmd] = await shell([
    'node -e "console.log(1)"',
    'node script.js',
    'node',
    'node -v',
    'node --test test/price.test.js',
  ]);
  for (const r of [evalCmd, scriptCmd, bareCmd]) {
    assert.equal(r.exitCode, 1, `不支持的 node 命令应返回退出码 1，实际：${JSON.stringify(r)}`);
    assert.doesNotMatch(r.output, /command not found/i);
    assert.match(r.output, /node --test/);
    assert.match(r.output, /npm test/);
  }
  assert.deepEqual(verCmd, { output: 'v22.11.0\n', exitCode: 0 });
  assert.match(testCmd.output, /test\/price\.test\.js/);
});
});
