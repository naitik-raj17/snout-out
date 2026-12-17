import { HttpError, json } from './lib/http.mjs';
import { PhotoError } from './lib/photos.mjs';
import * as spots from './routes/spots.mjs';
import * as volunteers from './routes/volunteers.mjs';
import * as rescue from './routes/rescue.mjs';
import * as community from './routes/community.mjs';
import * as demo from './routes/demo.mjs';

const routes = Object.assign({}, ...[spots, volunteers, rescue, community, demo].map(m => m.routes));

export const handler = async (e) => {
  try {
    const run = routes[e.routeKey];
    if (!run) throw new HttpError(404, 'not found');
    let body;
    try { body = JSON.parse((e.isBase64Encoded ? Buffer.from(e.body, 'base64').toString() : e.body) || '{}') ?? {}; }
    catch { throw new HttpError(400, 'bad json'); }
    // claims are set only on routes where API Gateway has already checked the login
    const claims = e.requestContext?.authorizer?.jwt?.claims;
    const result = await run({ body, claims, me: claims?.sub, id: e.pathParameters?.id, token: e.pathParameters?.token, headers: e.headers ?? {}, now: Date.now() });
    return json(e.routeKey === 'POST /reports' ? 201 : 200, result);
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { error: err.message });
    if (err instanceof PhotoError) return json(400, { error: err.message });
    console.error(e.routeKey, err);
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
};
