import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BLOCKED_SEGMENTS = new Set([
  'node_modules',
  'server.js',
  'server.test.js',
  'package.json',
  'package-lock.json',
  'metadata.json',
]);

export function isBlockedRequestPath(reqPath) {
  let decoded = reqPath;
  try {
    decoded = decodeURIComponent(reqPath);
  } catch {
    return true;
  }
  const normalized = path.posix.normalize(decoded);
  const segments = normalized.split('/').filter(Boolean);
  if (segments.some((seg) => seg.startsWith('.') || BLOCKED_SEGMENTS.has(seg))) {
    return true;
  }
  return false;
}

export function createApp(rootDir = __dirname) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    if (isBlockedRequestPath(req.path)) {
      return res.status(404).type('text/plain').send('Not Found');
    }
    next();
  });

  app.use(
    express.static(rootDir, {
      index: 'index.html',
      dotfiles: 'ignore',
      redirect: true,
    })
  );

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Not Found');
  });

  return app;
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isEntrypoint) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Mie's Project Hub server running at http://${HOST}:${PORT}`);
  });
}
