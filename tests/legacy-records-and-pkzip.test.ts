import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  buildLegacyProjectZip,
  createPkzipArchive,
} from '../src/lib/project-course/pkzip';
import {
  buildRawLegacyBackupPayload,
  probeLegacyRecords,
  type ReadOnlyLegacyRecordBackend,
} from '../src/lib/project-course/legacy-records-probe';
import { projectDraftKey, type ProjectDraftRecord } from '../src/lib/project-course/drafts';
import { projectProgressKey } from '../src/lib/project-course/progress';
import { firstModelStarter } from '../src/lib/project-course/stage-one';

function keyString(key: string | readonly [string, string]): string {
  return typeof key === 'string' ? key : JSON.stringify(key);
}

test('PKZIP builder produces a genuine archive that extracts exact UTF-8 source files and manifest.json', () => {
  const draftRecord: ProjectDraftRecord = {
    schema: 1,
    current: {
      project: {
        id: 'business-assistant',
        version: '1.2.0',
        entry: 'src/main.ts',
        files: {
          'src/main.ts': 'export async function run(input: string) {\n  return `已收到：${input}`;\n}\n',
          'src/helpers/format.ts': 'export const currency = "¥";\nexport const label = "经营月报";\n',
        },
      },
      base: {
        lessonId: 'first-model-request',
        stage: 'S1',
        kind: 'starter',
        project: firstModelStarter,
      },
      revision: 18,
      updatedAt: '2026-12-03T10:00:00.000Z',
    },
    checkpoints: [],
  };

  const built = buildLegacyProjectZip(draftRecord.current, {
    exportedAt: '2026-12-04T02:00:00.000Z',
    checkpointCount: 3,
  });

  assert.equal(built.filename, 'legacy-personal-project-r18.zip');
  // PKZIP magic header PK\x03\x04
  assert.equal(built.bytes[0], 0x50);
  assert.equal(built.bytes[1], 0x4b);
  assert.equal(built.bytes[2], 0x03);
  assert.equal(built.bytes[3], 0x04);

  const dir = mkdtempSync(join(tmpdir(), 'agent-lab-zip-test-'));
  try {
    const zipPath = join(dir, built.filename);
    writeFileSync(zipPath, built.bytes);

    // Use Python's standard zipfile module to verify CRC32, central directory, and exact UTF-8 extraction.
    const pyScript = `
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1], 'r') as zf:
    bad = zf.testzip()
    if bad is not None:
        raise RuntimeError(f'Corrupt zip entry: {bad}')
    out = {name: zf.read(name).decode('utf-8') for name in zf.namelist()}
print(json.dumps(out, ensure_ascii=False))
`;
    const stdout = execFileSync('python3', ['-c', pyScript, zipPath], { encoding: 'utf8' });
    const extracted = JSON.parse(stdout) as Record<string, string>;

    assert.equal(extracted['src/main.ts'], draftRecord.current.project.files['src/main.ts']);
    assert.equal(
      extracted['src/helpers/format.ts'],
      draftRecord.current.project.files['src/helpers/format.ts'],
    );
    assert.ok(extracted['manifest.json']);
    const manifest = JSON.parse(extracted['manifest.json']);
    assert.equal(manifest.revision, 18);
    assert.equal(manifest.checkpointCount, 3);
    assert.equal(manifest.projectId, 'business-assistant');
    assert.deepEqual(manifest.files.sort(), ['src/helpers/format.ts', 'src/main.ts']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // Path traversal must be rejected.
  assert.throws(() => createPkzipArchive([{ name: '../escape.ts', content: 'x' }]));
});

test('legacy records probe is strictly zero-write and accurately detects valid, corrupted, and migration-original records', async () => {
  const validDraft: ProjectDraftRecord = {
    schema: 1,
    current: {
      project: firstModelStarter,
      base: {
        lessonId: 'first-model-request',
        stage: 'S1',
        kind: 'starter',
        project: firstModelStarter,
      },
      revision: 4,
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    checkpoints: [],
  };

  // Case 1: Empty browser -> no amber dot, zero writes.
  const emptyBackend: ReadOnlyLegacyRecordBackend = {
    readIndexedDb: async () => null,
    readLocalStorage: () => null,
  };
  const emptyResult = await probeLegacyRecords(emptyBackend);
  assert.equal(emptyResult.hasLegacyHandwrittenRecords, false);
  assert.equal(emptyResult.hasAnyLegacyRecords, false);
  assert.equal(emptyResult.draft.present, false);
  assert.equal(emptyResult.progressV1.present, false);

  // Case 2: Valid legacy draft + migration-original progress backup -> amber dot lights up, read-only keys queried.
  const idbData = new Map<string, string>([
    [keyString(projectDraftKey), JSON.stringify(validDraft)],
    [keyString(['migration-original', projectProgressKey]), '{"schema":1,"readings":["old"]}'],
  ]);
  const lsData = new Map<string, string>([
    [projectProgressKey, '{corrupted-json'],
  ]);
  const readLog: string[] = [];

  const strictReadOnlyBackend: ReadOnlyLegacyRecordBackend = {
    readIndexedDb: async key => {
      readLog.push(`idb:${keyString(key)}`);
      return idbData.get(keyString(key)) ?? null;
    },
    readLocalStorage: key => {
      readLog.push(`ls:${key}`);
      return lsData.get(key) ?? null;
    },
  };

  const result = await probeLegacyRecords(strictReadOnlyBackend);
  assert.equal(result.hasLegacyHandwrittenRecords, true);
  assert.equal(result.draft.present, true);
  assert.equal(result.draft.corrupted, false);
  assert.equal(result.draft.parsed?.current.revision, 4);
  assert.equal(result.progressV1.present, true);
  assert.equal(result.progressV1.corrupted, true);
  assert.equal(result.progressV1.raw, '{corrupted-json');
  assert.equal(result.progressV1.migrationOriginalRaw, '{"schema":1,"readings":["old"]}');

  // Verify exact keys probed, including ['migration-original', key].
  assert.ok(readLog.includes(`idb:${projectDraftKey}`));
  assert.ok(readLog.includes(`idb:${JSON.stringify(['migration-original', projectDraftKey])}`));
  assert.ok(readLog.includes(`idb:${projectProgressKey}`));
  assert.ok(readLog.includes(`idb:${JSON.stringify(['migration-original', projectProgressKey])}`));

  // Raw backup payload preserves corrupted and migration-original strings verbatim.
  const rawPayload = buildRawLegacyBackupPayload(result);
  assert.equal(rawPayload.progressV1.raw, '{corrupted-json');
  assert.equal(rawPayload.progressV1.migrationOriginalRaw, '{"schema":1,"readings":["old"]}');

  // Case 3: Only clean valid v1 progress (no draft, no corruption, no migration-original) -> does NOT trigger handwritten amber dot.
  const cleanProgressOnly = await probeLegacyRecords({
    readIndexedDb: async key =>
      key === projectProgressKey
        ? JSON.stringify({ schema: 1, readings: ['first-model-request'], references: [], checks: {} })
        : null,
    readLocalStorage: () => null,
  });
  assert.equal(cleanProgressOnly.hasAnyLegacyRecords, true);
  assert.equal(cleanProgressOnly.hasLegacyHandwrittenRecords, false);
});
