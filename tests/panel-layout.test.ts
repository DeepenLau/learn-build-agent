import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePanelSizes } from '../src/lib/course/panel-layout';

test('width preferences accept three finite proportions and reject damaged storage', () => {
  assert.deepEqual(parsePanelSizes('[20,35,45]'), [20, 35, 45]);
  assert.deepEqual(parsePanelSizes('[16.6667,33.3333,50]'), [16.6667, 33.3333, 50]);
  for (const raw of [null, '', 'invalid', '{}', '[25,75]', '[0,40,60]', '[-10,50,60]', '[100,0,0]', '[10,10,10]', '["20",35,45]', '[1e400,35,45]', '[null,35,45]']) {
    assert.equal(parsePanelSizes(raw), null, String(raw));
  }
});

test('editor/result height preferences are validated separately from column widths', () => {
  assert.deepEqual(parsePanelSizes('[60,40]', 2), [60, 40]);
  for (const raw of ['[16,38,46]', '[0,100]', '[50,40]', '["60",40]', '{"editor":60,"results":40}', 'invalid']) {
    assert.equal(parsePanelSizes(raw, 2), null, raw);
  }
  assert.equal(parsePanelSizes('[60,40]'), null);
});
