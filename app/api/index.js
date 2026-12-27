// The app as a Vercel function. Pages and pictures are served from public/ by Vercel, this answers the rest.
import fs from 'node:fs';
import path from 'node:path';
import { makeSeries } from '../public/engine.js';
import { DATA } from '../lib/http/files.js';
import { makeHandler } from '../lib/http/handler.js';
import { makeForecastJobs } from '../lib/jobs/forecasts.js';
import { makeFreshener } from '../lib/jobs/freshen.js';
import { openStore } from '../lib/store.js';
import { openBook } from '../lib/book.js';
import { makeWeather } from '../lib/weather.js';

const url = process.env.TURSO_DATABASE_URL,
  authToken = process.env.TURSO_AUTH_TOKEN;
// A function's own disk is wiped without warning. With no database the forecast still works, but saving is refused
// rather than quietly losing people's books.
const where = url ? { url, authToken } : ':memory:';

const series = makeSeries(JSON.parse(fs.readFileSync(path.join(DATA, 'tides.json')))),
  store = openStore(where),
  book = openBook(where),
  weather = makeWeather(),
  freshen = makeFreshener({ weather, jobs: makeForecastJobs({ store, weather, series }) }),
  handler = makeHandler({ store, weather, book, hosted: true, canSave: !!url });

export default async function (req, res) {
  if (/^\/api\/(state|trips|bites)\b/.test(req.url)) await freshen(); // each of these answers with the weather
  return handler(req, res);
}
