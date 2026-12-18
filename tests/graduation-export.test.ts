import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const execFileAsync = promisify(execFile);
import { lessons } from '../src/lib/lessons/curriculum';
import { buildGraduationFiles, buildMiniAgentZip } from '../src/lib/lessons/export/bundle';
import { referenceOf } from '../src/lib/lessons/practice';
import { practiceVersion, type SavedLesson } from '../src/lib/lessons/progress';

test('结课导出包包含 4 个文件并注明未通过综合课的参考实现补齐', () => {
  const files = buildGraduationFiles(() => null);
  assert.deepEqual(
    files.map((f) => f.name),
    ['mini-agent.ts', 'runtime.ts', 'checks.ts', 'README.md'],
  );
  const mini = String(files[0].content);
  assert.ok(mini.includes('已用参考实现补齐'), '未通过的综合课应注明用参考实现补齐');
});

test('课时代码更新前通过的旧草稿不拼进导出包，改用参考实现', () => {
  const stale: SavedLesson = {
    phase: 'write',
    code: '// 已提供：model()\nasync function main() { await model({ input: "旧写法" }); }',
    pending: null, ran: true, submitted: true, passed: true, hints: 0,
    version: 'old',
  };
  const mini = String(buildGraduationFiles((id) => (id === 'graduation' ? stale : null))[0].content);
  assert.ok(!mini.includes('旧写法') && !mini.includes('model({'), '导出包里不应出现旧草稿');
  assert.ok(mini.includes('client.responses.create'), '应改用参考实现');
});

test('开着真实模型时保存的草稿，导出时模型名换回课程默认值', () => {
  const reference = referenceOf(lessons.graduation);
  assert.ok(reference.includes('model: "gpt-4.1-mini"'));
  const saved: SavedLesson = {
    phase: 'write',
    code: reference.split('model: "gpt-4.1-mini"').join('model: "deepseek-flash"'),
    pending: null, ran: true, submitted: true, passed: true, hints: 0,
    version: practiceVersion(lessons.graduation.practice),
    model: 'deepseek-flash',
  };
  const mini = String(buildGraduationFiles((id) => (id === 'graduation' ? saved : null))[0].content);
  assert.ok(!mini.includes('deepseek-flash') && mini.includes('model: "gpt-4.1-mini"'));
});

test('结课导出 zip 解压后可用 bun 和 node 运行 mini-agent.ts 与 checks.ts', async () => {
  const savedGrad: SavedLesson = {
    phase: 'write',
    code: referenceOf(lessons.graduation),
    pending: null,
    ran: true,
    submitted: true,
    passed: true,
    hints: 0,
    version: practiceVersion(lessons.graduation.practice),
  };
  const zip = buildMiniAgentZip((id) => (id === 'graduation' ? savedGrad : null));
  const dir = mkdtempSync(join(tmpdir(), 'agent-lab-export-'));
  try {
    const zipPath = join(dir, 'mini-agent.zip');
    const outDir = join(dir, 'unzipped');
    writeFileSync(zipPath, zip);
    execFileSync('unzip', ['-q', zipPath, '-d', outDir]);

    const miniSource = readFileSync(join(outDir, 'mini-agent.ts'), 'utf8');
    assert.ok(miniSource.includes('来自你通过的课时代码'), '通过 8.1 时应使用学员通过的代码');
    assert.ok(miniSource.includes('已用参考实现补齐'), '未通过的 3.5/5.4/6.5 应注明补齐');

    // 用 bun 跑模拟模式下的 mini-agent.ts 和 checks.ts（不带任何 API Key）
    const env = { ...process.env };
    delete env.OPENAI_API_KEY;
    delete env.OPENAI_BASE_URL;
    delete env.OPENAI_MODEL;

    const [{ stdout: bunRun }, { stdout: bunChecks }, { stdout: nodeRun }, { stdout: nodeChecks }] = await Promise.all([
      execFileAsync('bun', ['mini-agent.ts'], { cwd: outDir, env, encoding: 'utf8' }),
      execFileAsync('bun', ['checks.ts'], { cwd: outDir, env, encoding: 'utf8' }),
      execFileAsync('node', ['mini-agent.ts'], { cwd: outDir, env, encoding: 'utf8' }),
      execFileAsync('node', ['checks.ts'], { cwd: outDir, env, encoding: 'utf8' }),
    ]);
    assert.ok(bunRun.includes('18°C') && bunRun.includes('带伞'), `bun mini-agent.ts 输出异常：${bunRun}`);
    assert.ok(bunChecks.includes('共 5 项检查，通过 5 项'), `bun checks.ts 输出异常：${bunChecks}`);
    assert.ok(nodeRun.includes('18°C') && nodeRun.includes('带伞'), `node mini-agent.ts 输出异常：${nodeRun}`);
    assert.ok(nodeChecks.includes('共 5 项检查，通过 5 项'), `node checks.ts 输出异常：${nodeChecks}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
