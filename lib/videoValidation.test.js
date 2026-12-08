import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBase64Image,
  validateVideoRequest,
  formatGeminiVideoError,
} from './videoValidation.js';

const SAMPLE_PNG_B64 = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
).toString('base64');

test('extractBase64Image parses data URLs and rejects unsupported MIME types', () => {
  const ok = extractBase64Image(`data:image/png;base64,${SAMPLE_PNG_B64}`);
  assert.equal(ok.ok, true);
  assert.equal(ok.mimeType, 'image/png');
  assert.equal(ok.data, SAMPLE_PNG_B64);

  const jpgAlias = extractBase64Image(SAMPLE_PNG_B64, 'image/jpg');
  assert.equal(jpgAlias.ok, true);
  assert.equal(jpgAlias.mimeType, 'image/jpeg');

  const badMime = extractBase64Image(`data:image/gif;base64,${SAMPLE_PNG_B64}`);
  assert.equal(badMime.ok, false);
});

test('validateVideoRequest accepts 16:9 and 9:16 and rejects invalid aspect ratios', () => {
  const res169 = validateVideoRequest({
    imageData: `data:image/png;base64,${SAMPLE_PNG_B64}`,
    aspectRatio: '16:9',
    prompt: 'Slow orbital camera sweep with subtle light bloom',
  });
  assert.equal(res169.ok, true);
  assert.equal(res169.value.aspectRatio, '16:9');

  const res916 = validateVideoRequest({
    imageData: SAMPLE_PNG_B64,
    mimeType: 'image/webp',
    aspectRatio: '9:16',
    prompt: '',
  });
  assert.equal(res916.ok, true);
  assert.equal(res916.value.aspectRatio, '9:16');
  assert.ok(res916.value.prompt.length > 10);

  const badRatio = validateVideoRequest({
    imageData: `data:image/png;base64,${SAMPLE_PNG_B64}`,
    aspectRatio: '4:3',
    prompt: 'Pan left',
  });
  assert.equal(badRatio.ok, false);
  assert.equal(badRatio.status, 400);
});

test('formatGeminiVideoError maps permission, quota, and timeout errors cleanly', () => {
  const forbidden = formatGeminiVideoError({ status: 403, message: 'Permission denied for paid model' });
  assert.equal(forbidden.status, 403);
  assert.match(forbidden.error, /gemini-omni-1\.2-flash/);

  const rateLimited = formatGeminiVideoError({ status: 429, message: 'Quota exceeded' });
  assert.equal(rateLimited.status, 429);

  const timedOut = formatGeminiVideoError(new Error('Request aborted due to timeout'));
  assert.equal(timedOut.status, 504);
});
