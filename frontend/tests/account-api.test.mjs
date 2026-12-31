import test from 'node:test';
import assert from 'node:assert/strict';
import { accountApi, userApi, accountRequest, AccountRequestError } from '../src/services/accountApi.ts';

const token = { CSRF_HEADER: 'X-CSRF-TOKEN', CSRF_TOKEN: 'test-session-token' };
const ok = data => new Response(JSON.stringify({ SUCCESS: true, DATA: data }), { status: 200, headers: { 'Content-Type': 'application/json' } });
test('login obtains session CSRF before form submission and sends same-origin cookies without caching', async () => {
  const original = globalThis.fetch; const calls = [];
  globalThis.fetch = async (path, init) => { calls.push({ path, init }); return path === '/api/auth/session' ? ok(token) : new Response(null, { status: 204 }); };
  try {
    await accountApi.login('tester', 'test-only-credential');
    assert.deepEqual(calls.map(c => c.path), ['/api/auth/session', '/api/auth/login']);
    const { init } = calls[1];
    assert.equal(init.credentials, 'same-origin'); assert.equal(init.cache, 'no-store');
    assert.equal(init.headers.get('X-CSRF-TOKEN'), token.CSRF_TOKEN);
    assert.equal(init.body.get('LOGIN_ID'), 'tester'); assert.equal(init.body.get('PASSWORD'), 'test-only-credential');
  } finally { globalThis.fetch = original; }
});
test('each mutation refreshes token, account reset and unlock use different endpoints and payloads', async () => {
  const original = globalThis.fetch; const calls = [];
  globalThis.fetch = async (path, init) => { calls.push({ path, init }); return path === '/api/auth/session' ? ok(token) : new Response(null, { status: 204 }); };
  try {
    await userApi.resetPassword('user/one', 'test-only-credential'); await userApi.unlock('user/one');
    assert.equal(calls.filter(c => c.path === '/api/auth/session').length, 2);
    assert.equal(calls[1].path, '/api/core/users/user%2Fone/password-reset');
    assert.deepEqual(JSON.parse(calls[1].init.body), { TEMPORARY_PASSWORD: 'test-only-credential' });
    assert.equal(calls[3].path, '/api/core/users/user%2Fone/unlock'); assert.equal(calls[3].init.body, undefined);
  } finally { globalThis.fetch = original; }
});
test('query encodes filters and GET never triggers a CSRF write request', async () => {
  const original = globalThis.fetch; const calls = [];
  globalThis.fetch = async (path, init) => { calls.push({ path, init }); return ok([]); };
  try {
    await userApi.find('개발&QA', 'Y', 'N');
    assert.equal(calls.length, 1);
    const url = new URL(calls[0].path, 'http://localhost');
    assert.equal(url.searchParams.get('KEYWORD'), '개발&QA'); assert.equal(url.searchParams.get('LOCKED_YN'), 'N');
  } finally { globalThis.fetch = original; }
});
test('401 and field errors preserve status for clearing private UI state without exposing request credentials', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ MESSAGE: '다시 로그인해 주세요.' }), { status: 401 });
  try {
    await assert.rejects(() => userApi.find('', '', ''), e => e instanceof AccountRequestError && e.status === 401 && e.message === '다시 로그인해 주세요.');
    globalThis.fetch = async () => new Response(JSON.stringify({ FIELD_ERRORS: [{ FIELD_NAME: 'EMAIL', MESSAGE: '형식 오류' }] }), { status: 400 });
    await assert.rejects(() => accountRequest('/api/core/users'), /EMAIL: 형식 오류/);
  } finally { globalThis.fetch = original; }
});

test('Vite HTML fallback and missing auth route report proxy configuration instead of a generic login error', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('<!doctype html><div id="root"></div>', { headers: { 'Content-Type': 'text/html' } });
    await assert.rejects(() => accountApi.session(), error => error instanceof AccountRequestError && error.status === 502 && error.message.includes('/api/auth'));
    globalThis.fetch = async () => new Response('Not found', { status: 404 });
    await assert.rejects(() => accountApi.session(), /인증 API를 찾지 못했습니다/);
    globalThis.fetch = async () => new Response('proxy connection refused', { status: 502 });
    await assert.rejects(() => accountApi.session(), /8080\/8081/);
    globalThis.fetch = async () => { throw new TypeError('network failed'); };
    await assert.rejects(() => accountApi.session(), error => error instanceof AccountRequestError && error.status === 0);
  } finally { globalThis.fetch = original; }
});

test('an expired protected request notifies the shared shell but incorrect login does not expire another session', async () => {
  const originalFetch = globalThis.fetch, originalWindow = globalThis.window;
  const events = [];
  globalThis.window = { dispatchEvent: event => events.push(event.type) };
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ MESSAGE: '세션 만료' }), { status: 401 });
    await assert.rejects(() => userApi.find('', '', ''), AccountRequestError);
    assert.deepEqual(events, ['basekit:account-session-invalidated']);
    globalThis.fetch = async path => path === '/api/auth/session' ? ok(token) : new Response(JSON.stringify({ MESSAGE: '로그인 실패' }), { status: 401 });
    await assert.rejects(() => accountApi.login('tester', 'test-only-credential'), /로그인 실패/);
    assert.equal(events.length, 1);
  } finally { globalThis.fetch = originalFetch; if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow; }
});
