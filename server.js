import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  validateVideoRequest,
  formatGeminiVideoError,
} from './lib/videoValidation.js';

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
  if (
    segments.some(
      (seg) =>
        seg.startsWith('.') ||
        BLOCKED_SEGMENTS.has(seg) ||
        seg.endsWith('.test.js')
    )
  ) {
    return true;
  }
  return false;
}

async function defaultGenerateVideo({ data, mimeType, prompt, aspectRatio }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable photo-to-video generation.'
    );
    err.status = 503;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: aspectRatio,
      },
    },
    { timeout: 300000 }
  );

  const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
  const videoPart = outputs.find(
    (part) =>
      part &&
      (part.type === 'video' ||
        (typeof part.mime_type === 'string' &&
          part.mime_type.startsWith('video/')))
  );

  if (!videoPart || (!videoPart.data && !videoPart.uri)) {
    const textPart = outputs.find((part) => part && part.type === 'text' && part.text);
    const reason = textPart?.text
      ? `Model returned text instead of video: ${textPart.text}`
      : 'Gemini API did not return a video output for this request.';
    const err = new Error(reason);
    err.status = 502;
    throw err;
  }

  return {
    videoData: videoPart.data || null,
    videoUri: videoPart.uri || null,
    mimeType: videoPart.mime_type || 'video/mp4',
    aspectRatio,
  };
}

export function createApp(rootDir = __dirname, options = {}) {
  const app = express();
  const generateVideo = options.generateVideo || defaultGenerateVideo;
  app.disable('x-powered-by');

  app.use(express.json({ limit: '16mb' }));

  app.post('/api/animate-video', async (req, res) => {
    const validated = validateVideoRequest(req.body);
    if (!validated.ok) {
      return res.status(validated.status).json({ error: validated.error });
    }

    try {
      const result = await generateVideo(validated.value);
      return res.status(200).json(result);
    } catch (err) {
      if (err?.status === 503) {
        return res.status(503).json({ error: err.message });
      }
      const mapped = formatGeminiVideoError(err);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  app.use((req, res, next) => {
    if (isBlockedRequestPath(req.path)) {
      return res.status(404).type('text/plain').send('Not Found');
    }
    next();
  });

  app.use(
    '/vendor/three',
    express.static(path.join(rootDir, 'node_modules', 'three'), {
      dotfiles: 'ignore',
      maxAge: '1d',
      fallthrough: false,
    })
  );

  app.use(
    express.static(rootDir, {
      index: 'index.html',
      dotfiles: 'ignore',
      redirect: true,
    })
  );

  app.use((err, _req, res, next) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Uploaded image payload is too large. Please keep images under 10 MB.',
      });
    }
    if (err?.status === 404) {
      return res.status(404).type('text/plain').send('Not Found');
    }
    return next(err);
  });

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Not Found');
  });

  return app;
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isEntrypoint) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Mie's Project Hub server running at http://${HOST}:${PORT}`);
  });
}
