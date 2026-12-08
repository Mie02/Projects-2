import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp, isBlockedRequestPath } from './server.js';

function request(server, reqPath) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    http
      .get(`http://127.0.0.1:${port}${reqPath}`, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body });
        });
      })
      .on('error', reject);
  });
}

test('isBlockedRequestPath blocks server/config/dotfiles and allows public assets', () => {
  assert.equal(isBlockedRequestPath('/server.js'), true);
  assert.equal(isBlockedRequestPath('/package.json'), true);
  assert.equal(isBlockedRequestPath('/node_modules/express/package.json'), true);
  assert.equal(isBlockedRequestPath('/.git/config'), true);
  assert.equal(isBlockedRequestPath('/index.html'), false);
  assert.equal(isBlockedRequestPath('/projects.json'), false);
  assert.equal(isBlockedRequestPath('/projects/indoor-ar-studio/index.html'), false);
});

test('server serves index.html, projects.json, and subproject pages while blocking internal files', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => server.close());

  const home = await request(server, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /MIE'S PROJECT HUB/);

  const catalog = await request(server, '/projects.json');
  assert.equal(catalog.status, 200);
  const parsed = JSON.parse(catalog.body);
  assert.ok(Array.isArray(parsed) && parsed.length > 0);

  const subproject = await request(server, '/projects/indoor-ar-studio/index.html');
  assert.equal(subproject.status, 200);
  assert.match(subproject.body, /Indoor Route & AR Waypoint Studio/);

  const blocked = await request(server, '/server.js');
  assert.equal(blocked.status, 404);

  const missing = await request(server, '/does-not-exist.html');
  assert.equal(missing.status, 404);
});
