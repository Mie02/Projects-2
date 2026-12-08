export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const ALLOWED_ASPECT_RATIOS = new Set(['16:9', '9:16']);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PROMPT_LENGTH = 800;

const DATA_URL_RE = /^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/s;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

export function normalizeMimeType(mime) {
  if (typeof mime !== 'string') return '';
  const cleaned = mime.trim().toLowerCase();
  if (cleaned === 'image/jpg') return 'image/jpeg';
  return cleaned;
}

export function extractBase64Image(rawInput, explicitMimeType = '') {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return { ok: false, error: 'Please upload or capture an image first.' };
  }

  let mimeType = normalizeMimeType(explicitMimeType);
  let base64 = rawInput.trim();

  const match = base64.match(DATA_URL_RE);
  if (match) {
    mimeType = normalizeMimeType(match[1]);
    base64 = match[2];
  }

  base64 = base64.replace(/\s+/g, '');

  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return {
      ok: false,
      error: 'Unsupported image format. Please use PNG, JPEG, or WebP.',
    };
  }

  if (base64.length < 32 || !BASE64_RE.test(base64)) {
    return { ok: false, error: 'Image data is invalid or corrupted.' };
  }

  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const byteLength = Math.floor((base64.length * 3) / 4) - padding;

  if (byteLength <= 0) {
    return { ok: false, error: 'Image file appears to be empty.' };
  }

  if (byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Image exceeds the 10 MB size limit. Please choose a smaller photo.',
    };
  }

  return { ok: true, data: base64, mimeType, byteLength };
}

export function validateVideoRequest(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, status: 400, error: 'Invalid request payload.' };
  }

  const extracted = extractBase64Image(payload.imageData, payload.mimeType);
  if (!extracted.ok) {
    return { ok: false, status: 400, error: extracted.error };
  }

  const aspectRatio =
    typeof payload.aspectRatio === 'string' ? payload.aspectRatio.trim() : '16:9';
  if (!ALLOWED_ASPECT_RATIOS.has(aspectRatio)) {
    return {
      ok: false,
      status: 400,
      error: 'Aspect ratio must be either 16:9 (landscape) or 9:16 (portrait).',
    };
  }

  const rawPrompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
  const prompt = (
    rawPrompt ||
    'Subtle cinematic camera drift with realistic volumetric lighting and smooth atmospheric motion'
  ).slice(0, MAX_PROMPT_LENGTH);

  return {
    ok: true,
    value: {
      data: extracted.data,
      mimeType: extracted.mimeType,
      aspectRatio,
      prompt,
    },
  };
}

export function formatGeminiVideoError(err) {
  const status = Number(err?.status || err?.code || 0);
  const rawMessage = String(err?.message || 'Video generation failed.');
  const lower = rawMessage.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('permission') ||
    lower.includes('api key') ||
    lower.includes('billing') ||
    lower.includes('paid')
  ) {
    return {
      status: 403,
      error:
        'Video generation requires a Gemini API key with access to gemini-omni-1.2-flash (paid/billed project enabled). Check GEMINI_API_KEY permissions and try again.',
    };
  }

  if (status === 429 || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      error: 'Gemini video generation quota or rate limit was reached. Please retry in a moment.',
    };
  }

  if (lower.includes('timeout') || lower.includes('aborted')) {
    return {
      status: 504,
      error: 'Video generation timed out. Try a simpler motion prompt or retry.',
    };
  }

  if (status >= 400 && status < 500) {
    return {
      status,
      error: `Gemini API rejected the video request: ${rawMessage}`,
    };
  }

  return {
    status: 502,
    error: `Video generation failed: ${rawMessage}`,
  };
}
