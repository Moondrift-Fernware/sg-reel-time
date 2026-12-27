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
// A function's own disk is wiped without warning, so refuse to start rather than quietly lose people's books.
if (!url) throw new Error('TURSO_DATABASE_URL is not set.');

const series = makeSeries(JSON.parse(fs.readFileSync(path.join(DATA, 'tides.json')))),
  store = openStore({ url, authToken }),
  book = openBook({ url, authToken }),
  weather = makeWeather(),
  freshen = makeFreshener({ weather, jobs: makeForecastJobs({ store, weather, series }) }),
  handler = makeHandler({ store, weather, book, hosted: true });

export default async function (req, res) {
  if (req.url.startsWith('/api/state')) await freshen();
  return handler(req, res);
}
