import { timingSafeEqual } from 'node:crypto';
import { runNudge } from '../jobs.mjs';
import { HttpError, bad } from '../lib/http.mjs';

const allowed = given => {
  const key = Buffer.from(process.env.ADMIN_KEY ?? ''), got = Buffer.from(String(given ?? ''));
  return key.length >= 16 && key.length === got.length && timingSafeEqual(key, got);
};

export const routes = {
  // For the video: run the cold-night job now as if tonight were 3 °C, for ONE volunteer
  'POST /demo/cold-night': async ({ headers, body: { email } }) => {
    if (!allowed(headers['x-admin-key'])) throw new HttpError(403, 'Not allowed.');
    bad(typeof email === 'string' && email.includes('@'), 'Say which volunteer to email: {"email": "..."}');
    return runNudge({ forcedMin: 3, onlyEmail: email.toLowerCase() });
  },
};
