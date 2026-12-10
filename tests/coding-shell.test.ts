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
  assert.match(git.output, /位于分支 main[\s\S]*初始化 shop 项目/);
});
