import assert from 'node:assert/strict';
import test from 'node:test';
import { configValid, type ModelConfig } from '../src/lib/models/config';

test('model configuration keeps its key and model format boundaries', () => {
  const valid: ModelConfig = { provider: 'openai', apiKey: 'test-key', model: 'model-1' };
  for (const fields of [
    {}, { provider: 'deepseek' as const }, { apiKey: '!'.repeat(512) },
    { model: 'a'.repeat(100) }, { model: 'a.Model_1:variant/version-2' },
  ]) assert.equal(configValid({ ...valid, ...fields }), true);
  for (const fields of [
    { apiKey: 'short' }, { apiKey: 'a'.repeat(513) }, { apiKey: 'test key' },
    { apiKey: ' test-key' }, { apiKey: 'test-key\n' }, { apiKey: '密钥test-key' },
    { model: '' }, { model: 'a'.repeat(101) }, { model: '-model' },
    { model: 'model name' }, { model: 'model ' }, { model: '模型' },
  ]) assert.equal(configValid({ ...valid, ...fields }), false);
});
