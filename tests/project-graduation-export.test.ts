import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createProjectArchive } from '../src/lib/project-course/export';
import { graduationPersonalAfter } from '../scripts/fixtures/project-graduation-personal';

test('the personal graduation archive includes reproducible instructions and the existing evaluation client', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'graduation-delivery-'));
  try {
    const archive = await createProjectArchive(graduationPersonalAfter);
    await writeFile(join(directory, 'project.tar'), archive);
    execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
    const pkg = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.verify, 'node verify.mjs');
    assert.ok(Object.values(pkg.dependencies).every(version => typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version)));
    const instructions = await readFile(join(directory, 'GRADUATION.md'), 'utf8');
    assert.match(instructions, /19900/);
    assert.match(instructions, /pnpm verify/);
    assert.match(instructions, /默认.*学习者/);
    assert.ok((await readFile(join(directory, 'verify.mjs'))).length > 100);
    for (const [file, source] of Object.entries(graduationPersonalAfter.files)) assert.equal(await readFile(join(directory, 'project', file), 'utf8'), source);
    const names = execFileSync('tar', ['-tf', 'project.tar'], { cwd: directory, encoding: 'utf8' });
    assert.doesNotMatch(names, /\.course-|\.project-conversations|(?:^|\n)\.env\n|node_modules/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
