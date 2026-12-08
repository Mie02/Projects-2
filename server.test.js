import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp, isBlockedRequestPath } from './server.js';

function request(server, reqPath, { method = 'GET', body = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    const payload = body !== null ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload !== null) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: reqHeaders,
      },
      (res) => {
        let responseBody = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          responseBody += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body: responseBody });
        });
      }
    );
    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

const SAMPLE_PNG_B64 = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
).toString('base64');

test('isBlockedRequestPath blocks server/config/test/dotfiles and allows public assets', () => {
  assert.equal(isBlockedRequestPath('/server.js'), true);
  assert.equal(isBlockedRequestPath('/package.json'), true);
  assert.equal(isBlockedRequestPath('/node_modules/express/package.json'), true);
  assert.equal(isBlockedRequestPath('/lib/scenePresets.test.js'), true);
  assert.equal(isBlockedRequestPath('/.git/config'), true);
  assert.equal(isBlockedRequestPath('/index.html'), false);
  assert.equal(isBlockedRequestPath('/vendor/three/build/three.module.js'), false);
  assert.equal(isBlockedRequestPath('/projects.json'), false);
});

test('server serves index.html, Three.js module, projects.json, and blocks internal files', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => server.close());

  const home = await request(server, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /MIE'S PROJECT HUB/);

  const threeMod = await request(server, '/vendor/three/build/three.module.js');
  assert.equal(threeMod.status, 200);
  assert.match(threeMod.body, /WebGLRenderer/);

  const catalog = await request(server, '/projects.json');
  assert.equal(catalog.status, 200);
  const parsed = JSON.parse(catalog.body);
  assert.ok(Array.isArray(parsed) && parsed.length > 0);

  const blocked = await request(server, '/server.js');
  assert.equal(blocked.status, 404);

  const blockedTest = await request(server, '/lib/videoValidation.test.js');
  assert.equal(blockedTest.status, 404);
});

test('POST /api/animate-video validates payloads and forwards valid requests to generator', async (t) => {
  let receivedArgs = null;
  const app = createApp(undefined, {
    generateVideo: async (args) => {
      receivedArgs = args;
      return {
        videoData: 'AAAA',
        videoUri: null,
        mimeType: 'video/mp4',
        aspectRatio: args.aspectRatio,
      };
    },
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => server.close());

  const badRatio = await request(server, '/api/animate-video', {
    method: 'POST',
    body: {
      imageData: `data:image/png;base64,${SAMPLE_PNG_B64}`,
      aspectRatio: '1:1',
      prompt: 'Zoom in',
    },
  });
  assert.equal(badRatio.status, 400);

  const valid = await request(server, '/api/animate-video', {
    method: 'POST',
    body: {
      imageData: `data:image/png;base64,${SAMPLE_PNG_B64}`,
      aspectRatio: '9:16',
      prompt: 'Slow vertical crane shot',
    },
  });
  assert.equal(valid.status, 200);
  const json = JSON.parse(valid.body);
  assert.equal(json.mimeType, 'video/mp4');
  assert.equal(json.aspectRatio, '9:16');
  assert.equal(receivedArgs.mimeType, 'image/png');
  assert.equal(receivedArgs.aspectRatio, '9:16');
});
