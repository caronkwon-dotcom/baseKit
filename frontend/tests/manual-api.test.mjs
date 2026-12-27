import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function harness(status, data) {
  const calls = [];
  const defaults = { PROGRAM_KEY: 'DEMO', KIND: 'USER', TITLE: 'default', CONTENT: '# default', VERSION: '', SOURCE: 'DEFAULT' };
  const source = ts.transpileModule(readFileSync(new URL('../src/features/manuals/manualApi.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, encodeURIComponent, Error,
    require: id => id.includes('defaultManuals') ? { defaultManual: () => defaults } : {},
    fetch: async (url, init) => { calls.push({ url, init }); return { ok: status >= 200 && status < 300, status, json: async () => status >= 200 && status < 300 ? { SUCCESS: true, DATA: data } : { MESSAGE: `failure-${status}` } }; },
  });
  return { api: exports.manualApi, calls, defaults };
}

test('manual fallback is only used for missing server revisions, not forbidden or failed requests', async () => {
  const missing = harness(404);
  assert.equal(await missing.api.read('DEMO', 'USER'), missing.defaults);
  for (const status of [403, 500, 503]) {
    const blocked = harness(status);
    await assert.rejects(blocked.api.read('DEMO', 'USER'), error => error.status === status);
  }
});

test('manual save carries the exact expected revision and never supplies client role credentials', async () => {
  const value = { PROGRAM_KEY: 'DEMO', KIND: 'USER', TITLE: 'title', CONTENT: '# body', VERSION: 'old-version' };
  const saved = harness(200, { ...value, VERSION: 'new-version' });
  assert.equal((await saved.api.save(value)).VERSION, 'new-version');
  assert.equal(saved.calls[0].url, '/api/core/manuals/DEMO/USER');
  assert.deepEqual(JSON.parse(saved.calls[0].init.body), { TITLE: 'title', CONTENT: '# body', EXPECTED_VERSION: 'old-version' });
  assert.equal(saved.calls[0].init.credentials, 'same-origin');
  const conflict = harness(409);
  await assert.rejects(conflict.api.save(value), error => error.status === 409);
  assert.equal(value.VERSION, 'old-version');
});
