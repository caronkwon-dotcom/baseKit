import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { AccountRequestError } from '../src/services/accountApi.ts';

function harness(file, modules) {
  const slots = []; let cursor = 0; let effects = [];
  const memo = (fn, deps) => { const key = cursor++; const old = slots[key]; if (!old || deps.some((v, i) => !Object.is(v, old.deps[i]))) slots[key] = { deps, value: fn() }; return slots[key].value; };
  const react = {
    useState(initial) { const key = cursor++; if (!(key in slots)) slots[key] = typeof initial === 'function' ? initial() : initial; return [slots[key], next => { slots[key] = typeof next === 'function' ? next(slots[key]) : next; }]; },
    useRef(initial) { const key = cursor++; if (!(key in slots)) slots[key] = { current: initial }; return slots[key]; },
    useCallback: (fn, deps) => memo(() => fn, deps),
    useEffect(fn, deps) { const key = cursor++; const old = slots[key]; if (!old || deps.some((v, i) => !Object.is(v, old.deps[i]))) { slots[key] = { deps, cleanup: old?.cleanup }; effects.push(() => { slots[key].cleanup?.(); slots[key].cleanup = fn(); }); } },
  };
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  const require = id => id === 'react' ? react : id === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : modules(id);
  const source = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, require, Error, window: { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, confirm: () => true } });
  return { render() { cursor = 0; effects = []; return exports.default({ children: 'workspace' }); }, flushEffects() { effects.forEach(fn => fn()); } };
}
const component = name => ({ __esModule: true, default: name });
const find = (node, predicate) => {
  if (!node || typeof node !== 'object') return undefined;
  if (predicate(node)) return node;
  return [node.props?.children].flat(Infinity).map(child => find(child, predicate)).find(Boolean);
};
const tick = () => new Promise(resolve => setTimeout(resolve, 5));
const anonymous = { AUTHENTICATED: false, USER_ID: null, LOGIN_ID: null, USER_NAME: null, SYSTEM_ADMIN: false, PASSWORD_CHANGE_REQUIRED: false };
const administrator = { AUTHENTICATED: true, USER_ID: 'test-admin', LOGIN_ID: 'actual-admin', USER_NAME: '테스트 관리자', SYSTEM_ADMIN: true, PASSWORD_CHANGE_REQUIRED: false };
const provider = api => harness('../src/features/auth/AccountProvider.tsx', id => {
  if (id.endsWith('/accountApi')) return { accountApi: api, AccountRequestError };
  if (id === './accountContext') return { AccountContext: { Provider: 'AccountContext' } };
  return component(id.split('/').at(-1));
});

test('Top shows the authenticated identity and calls logout; anonymous Top opens login', async () => {
  let loggedOut = 0, opened = 0;
  let context = { session: administrator, checking: false, busy: false, error: '', openLogin: () => ++opened, openPassword() {}, logout: async () => { ++loggedOut; } };
  const top = harness('../src/features/auth/AccountControls.tsx', () => ({ useAccount: () => context }));
  const account = find(top.render(), node => node.props?.['aria-label'] === 'actual-admin 로그아웃');
  assert.ok(account); assert.equal(find(account, node => node.type === 'strong').props.children, 'actual-admin');
  account.props.onClick(); await tick(); assert.equal(loggedOut, 1); assert.equal(opened, 0);
  context = { ...context, session: anonymous };
  const guest = top.render(); assert.equal(guest.type, 'button'); assert.equal(guest.props.children, '로그인'); guest.props.onClick(); assert.equal(opened, 1);
});
test('global login updates shared session, clears the credential and opens mandatory password change', async () => {
  let submitted;
  const h = provider({ login: async (id, password) => { submitted = [id, password]; }, session: async () => ({ ...administrator, PASSWORD_CHANGE_REQUIRED: true }) });
  h.render().props.value.openLogin();
  let tree = h.render();
  find(tree, node => node.type === 'input' && node.props.autoComplete === 'username').props.onChange({ target: { value: 'actual-admin' } });
  find(tree, node => node.type === 'input' && node.props.autoComplete === 'current-password').props.onChange({ target: { value: 'test-only-credential' } });
  tree = h.render(); find(tree, node => node.type === 'FormModal').props.onSubmit(); await tick();
  tree = h.render(); assert.deepEqual(submitted, ['actual-admin', 'test-only-credential']);
  assert.equal(tree.props.value.session.LOGIN_ID, 'actual-admin');
  assert.equal(find(tree, node => node.type === 'FormModal').props.title, '내 비밀번호 변경');
  assert.equal(find(tree, node => node.type === 'input' && node.props.autoComplete === 'current-password').props.value, '');
});
test('global logout refreshes anonymous state and an old session response cannot restore a logged-out account', async () => {
  let resolveOld, calls = 0;
  const api = { logout: async () => ++calls, session: async () => administrator };
  const h = provider(api);
  await h.render().props.value.refreshSession(); assert.equal(h.render().props.value.session.AUTHENTICATED, true);
  api.session = () => new Promise(resolve => { resolveOld = resolve; });
  const old = h.render().props.value.refreshSession();
  api.session = async () => anonymous;
  await h.render().props.value.logout(); assert.equal(calls, 1); assert.equal(h.render().props.value.session.AUTHENTICATED, false);
  resolveOld(administrator); await old; assert.equal(h.render().props.value.session.AUTHENTICATED, false);
});
test('invalidated session is read again after the server clears it and a backend failure is displayed', async () => {
  let calls = 0;
  const api = { session: async () => { if (++calls === 1) throw new AccountRequestError('세션 만료', 401); return anonymous; } };
  const h = provider(api); await h.render().props.value.refreshSession(); assert.equal(calls, 2); assert.equal(h.render().props.value.session.AUTHENTICATED, false);
  api.session = async () => { throw new AccountRequestError('백엔드 포트 오류', 502); };
  await assert.rejects(() => h.render().props.value.refreshSession(), /포트 오류/);
  assert.equal(h.render().props.value.error, '백엔드 포트 오류'); assert.equal(h.render().props.value.session, null);
});
test('user grid shares Top session and hides previous private rows immediately on logout without a page login', async () => {
  let context = { session: administrator, checking: false, error: '', refreshSession: async () => anonymous };
  const row = { USER_ID: 'private-user', LOGIN_ID: 'private-user', USER_NAME: '검수 사용자' };
  const h = harness('../src/pages/UserManagePage.tsx', id => {
    if (id.endsWith('/accountContext')) return { useAccount: () => context };
    if (id.endsWith('/accountApi')) return { AccountRequestError, userApi: { find: async () => [row], roles: async () => [] } };
    return component(id.split('/').at(-1));
  });
  h.render(); h.flushEffects(); await tick();
  let tree = h.render(); assert.equal(find(tree, n => n.type === 'BaseKitDataGrid').props.rows.length, 1);
  assert.equal(find(tree, n => n.type === 'PageHeader').props.rightContent, undefined);
  context = { ...context, session: anonymous };
  tree = h.render(); assert.equal(find(tree, n => n.type === 'BaseKitDataGrid').props.rows.length, 0);
  assert.equal(find(tree, n => n.type === 'FormModal').props.open, false);
  assert.match(find(tree, n => n.type === 'BaseKitMessage').props.message, /우측 상단 로그인/);
});
