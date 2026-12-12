import assert from 'node:assert/strict';
import test from 'node:test';
import { compileLesson } from '../src/lib/lessons/compile';
import { runLesson, type RunOutcome } from '../src/lib/lessons/runner';

/** 在 coding agent 课的沙箱里依次运行几条命令，返回每条的 { output, exitCode }。 */
async function shell(commands: string[]) {
  const compiled = compileLesson(`async function main() { const all = []; for (const c of ${JSON.stringify(commands)}) all.push(await runCommand(c)); console.log(JSON.stringify(all)); }`);
  if (!compiled.ok) throw new Error(compiled.message);
  const out = await runLesson({ mode: 'run', js: compiled.js, exports: ['main'], provides: ['runCommand'], course: 'coding-agent', timeMs: 5000 });
  assert.equal(out.mode, 'run');
  const run = out as Extract<RunOutcome, { mode: 'run' }>;
  assert.equal(run.error, null);
  return JSON.parse(run.logs.map((l) => l.t).join('')) as { output: string; exitCode: number }[];
}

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
  assert.ok(/检查语法\nERROR 打包失败：src\/legacy\/coupon\.js 第 12 行/.test(build.output), build.output.slice(-200));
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
