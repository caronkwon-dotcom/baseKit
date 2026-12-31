import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, loadConfigFromFile } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const configFile = fileURLToPath(new URL('../vite.config.ts', import.meta.url));
test('common and dev-pm send every authentication route to their configured backend', async () => {
  const previous = process.env.BASEKIT_BACKEND_URL;
  delete process.env.BASEKIT_BACKEND_URL;
  try {
    for (const [mode, target] of [['common', 'http://localhost:8081'], ['dev-pm', 'http://localhost:8080']]) {
      const resolved = await loadConfigFromFile({ command: 'serve', mode }, configFile, root, 'silent');
      assert.equal(resolved.config.server.proxy['/api/auth'], target);
      assert.equal(resolved.config.server.proxy['/api/core'], target);
    }
  } finally { if (previous === undefined) delete process.env.BASEKIT_BACKEND_URL; else process.env.BASEKIT_BACKEND_URL = previous; }
});
test('real Vite proxy forwards session, login and logout with cookies, CSRF and form data', async () => {
  const requests = [];
  const backend = createHttpServer(async (request, response) => {
    let body = ''; for await (const part of request) body += part;
    requests.push({ path: request.url, method: request.method, headers: request.headers, body });
    if (request.url === '/api/auth/session') {
      response.setHeader('Content-Type', 'application/json');
      response.setHeader('Set-Cookie', 'TEST_SESSION=anonymous; Path=/; HttpOnly; SameSite=Lax');
      response.end(JSON.stringify({ SUCCESS: true, DATA: { AUTHENTICATED: false, CSRF_TOKEN: 'test-token' } }));
    } else { response.statusCode = 204; response.end(); }
  });
  await new Promise(resolve => backend.listen(0, '127.0.0.1', resolve));
  const previous = process.env.BASEKIT_BACKEND_URL;
  process.env.BASEKIT_BACKEND_URL = `http://127.0.0.1:${backend.address().port}`;
  let vite;
  try {
    const reservation = createHttpServer();
    await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
    const port = reservation.address().port;
    await new Promise(resolve => reservation.close(resolve));
    // Vite treats 0 as its default port; use a temporary free port without touching running user servers.
    vite = await createServer({ configFile, root, mode: 'common', logLevel: 'silent', server: { host: '127.0.0.1', port, hmr: false, watch: null } });
    await vite.listen();
    const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
    const session = await fetch(`${url}/api/auth/session`);
    assert.equal(session.status, 200); assert.equal((await session.json()).DATA.CSRF_TOKEN, 'test-token');
    assert.match(session.headers.get('set-cookie'), /HttpOnly/);
    for (const path of ['/api/auth/login', '/api/auth/logout']) {
      const response = await fetch(`${url}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: 'TEST_SESSION=anonymous', 'X-CSRF-TOKEN': 'test-token' }, body: new URLSearchParams({ LOGIN_ID: 'test-only-user', PASSWORD: 'test-only-credential' }) });
      assert.equal(response.status, 204);
    }
    assert.deepEqual(requests.map(r => r.path), ['/api/auth/session', '/api/auth/login', '/api/auth/logout']);
    assert.equal(requests[1].headers.cookie, 'TEST_SESSION=anonymous');
    assert.equal(requests[1].headers['x-csrf-token'], 'test-token');
    assert.equal(new URLSearchParams(requests[1].body).get('LOGIN_ID'), 'test-only-user');
  } finally {
    if (vite) await vite.close();
    backend.closeAllConnections(); await new Promise(resolve => backend.close(resolve));
    if (previous === undefined) delete process.env.BASEKIT_BACKEND_URL; else process.env.BASEKIT_BACKEND_URL = previous;
  }
});
