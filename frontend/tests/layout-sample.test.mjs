import assert from 'node:assert/strict';
import test from 'node:test';
import { createLayoutSampleRepository } from '../src/features/devGuide/layouts/layoutSample.repository.ts';

const all = { keyword: '', category: '', useYn: '' };
const emptyChanges = () => ({ INSERTED: [], UPDATED: [], DELETED: [] });

test('layout search combines filters, normalizes keywords, and returns isolated copies', () => {
  const repository = createLayoutSampleRepository();
  assert.equal(repository.search(all).length, 30);
  const found = repository.search({ keyword: ' sample_002 ', category: 'BUSINESS', useYn: 'Y' });
  assert.equal(found.length, 1);
  found[0].SAMPLE_NAME = 'must not leak';
  assert.notEqual(repository.search(all)[1].SAMPLE_NAME, 'must not leak');
  assert.equal(repository.search({ ...all, keyword: 'absent' }).length, 0);
});

test('batch save updates, inserts and deletes while preserving rows outside the search result', () => {
  const repository = createLayoutSampleRepository();
  const original = repository.search(all);
  const row = repository.search({ ...all, keyword: 'SAMPLE_002' })[0];
  repository.save({
    INSERTED: [{ ...row, SAMPLE_ID: ' NEW_ID ', SAMPLE_NAME: ' new name ' }],
    UPDATED: [{ ...row, SAMPLE_NAME: 'Changed' }],
    DELETED: ['SAMPLE_003'],
  });
  assert.equal(repository.search(all).length, 30);
  assert.equal(repository.search({ ...all, keyword: 'NEW_ID' })[0].SAMPLE_NAME, 'new name');
  assert.equal(repository.search({ ...all, keyword: 'SAMPLE_002' })[0].SAMPLE_NAME, 'Changed');
  assert.equal(repository.search({ ...all, keyword: 'SAMPLE_003' }).length, 0);
  assert.deepEqual(repository.search({ ...all, keyword: 'SAMPLE_004' })[0], original[3]);
});

test('duplicate ID outside filtered rows rejects the whole save atomically', () => {
  const repository = createLayoutSampleRepository();
  const before = repository.search(all);
  assert.throws(() => repository.save({
    INSERTED: [{ ...before[0], SAMPLE_ID: ' SAMPLE_030 ' }],
    UPDATED: [{ ...before[1], SAMPLE_NAME: 'must roll back' }],
    DELETED: ['SAMPLE_003'],
  }), /중복/);
  assert.deepEqual(repository.search(all), before);
});

test('duplicate new IDs are rejected and page instances never share saved state', () => {
  const first = createLayoutSampleRepository();
  const second = createLayoutSampleRepository();
  const row = first.search(all)[0];
  assert.throws(() => first.save({ ...emptyChanges(), INSERTED: [{ ...row, SAMPLE_ID: 'NEW' }, { ...row, SAMPLE_ID: ' NEW ' }] }), /중복/);
  first.save({ ...emptyChanges(), UPDATED: [{ ...row, SAMPLE_NAME: 'Saved only here' }] });
  assert.notEqual(first.search(all)[0].SAMPLE_NAME, second.search(all)[0].SAMPLE_NAME);
  assert.equal(createLayoutSampleRepository().search(all)[0].SAMPLE_NAME, second.search(all)[0].SAMPLE_NAME);
});
