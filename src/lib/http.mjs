export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const bad = (ok, message) => { if (!ok) throw new HttpError(400, message); };
export const within = (n, max) => typeof n === 'number' && Math.abs(n) <= max;
export const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const wholeNumber = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;
