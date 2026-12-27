// Turns a request into an answer. The same handler runs under node:http at home and as a function on Vercel.
import { fail, need } from './errors.js';
import { findFile } from './files.js';
import { isPublic, makeLimiter } from './visitor.js';
import { bookRoutes, isBookPath } from './routes/book.js';
import { recordRoutes, isRecordPath } from './routes/records.js';
import { makeForecast } from './routes/forecast.js';
import { makeGoogle } from '../google.js';

const HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex, nofollow, noarchive',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

const NO_SAVING = "Saving isn't switched on for this copy of the app yet.";

function send(res, { status = 200, body, type = 'application/json', cache = 'no-cache' }) {
  const isData = type === 'application/json' && typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, { ...HEADERS, 'content-type': type, 'cache-control': cache });
  res.end(isData ? JSON.stringify(body) : body);
}

// canSave: false means there is no lasting database, so anything that would be saved is refused instead of lost.
export function makeHandler({
  store,
  weather,
  records,
  book,
  finder,
  google = makeGoogle(),
  hosted = false,
  canSave = true,
  now = Date.now,
}) {
  const limit = makeLimiter({ hosted, now }),
    forecastRoutes = makeForecast({ store, weather, book, canSave, now });

  async function answer(req) {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (isRecordPath(path)) {
      need(!isPublic(req, hosted), 'Adding or deleting catch records only works on your home Wi-Fi.', 403);
      need(records, 'Not found', 404);
      return recordRoutes({ req, path, records, now });
    }
    if (isBookPath(path)) {
      need(canSave, NO_SAVING, 503);
      need(book, 'Not found', 404);
      return bookRoutes({ req, path, book, finder, google, limit, now });
    }
    if (path.startsWith('/api/')) {
      need(canSave || req.method !== 'POST', NO_SAVING, 503);
      return forecastRoutes({ req, path, canAddRecords: !!records && !isPublic(req, hosted) });
    }
    need(req.method !== 'POST', 'Not found', 404);
    if (path === '/robots.txt') return { body: 'User-agent: *\nDisallow: /\n', type: 'text/plain' };
    return findFile(path) ?? { status: 404, body: 'Not found', type: 'text/plain' };
  }

  return async function handler(req, res) {
    try {
      send(res, await answer(req));
    } catch (e) {
      const known = e instanceof URIError ? fail(404, 'Not found') : e;
      if (!known.status) console.error(e);
      send(res, {
        status: known.status ?? 500,
        body: { error: known.status ? known.message : 'Something went wrong.' },
      });
    }
  };
}
