// Runs the app on your own computer or NAS. For Vercel see api/index.js.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeSeries } from './public/engine.js';
import { DATA } from './lib/http/files.js';
import { makeHandler } from './lib/http/handler.js';
import { makeForecastJobs } from './lib/jobs/forecasts.js';
import { openStore } from './lib/store.js';
import { openBook } from './lib/book.js';
import { openRecords } from './lib/catch/records.js';
import { openFinder } from './lib/finder.js';
import { makeWeather } from './lib/weather.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url)),
  MIN = 60e3;

export const createApp = (parts) => http.createServer(makeHandler(parts));

// Optional extra catch feed, only used for the self-check. It isn't part of this repo.
async function openFeed() {
  const file = path.join(ROOT, 'lib', 'catch', 'live.js');
  if (process.env.NO_FEED || !fs.existsSync(file)) return null;
  return (await import(pathToFileURL(file).href)).openLive().start();
}

function openFishHelper() {
  const kit = process.env.FISH_KIT ?? path.join(process.env.LOCALAPPDATA ?? '', 'FishFinder');
  return openFinder({
    python: process.env.FISH_PYTHON ?? path.join(kit, 'venv', 'Scripts', 'python.exe'),
    script: path.join(ROOT, 'fishid', 'worker.py'),
  });
}

function startTimers({ weather, jobs }) {
  const every = (minutes, job) => setInterval(job, minutes * MIN);
  const lightning = () => weather.lightning(Date.now()),
    stations = () => weather.nea(Date.now());
  const forecasts = async () => {
    jobs.savePlans(Date.now());
    await weather.hourly(Date.now());
    jobs.lockForecasts(Date.now());
  };
  lightning();
  stations().then(() => weather.history(Date.now()));
  forecasts();
  every(2, lightning);
  every(5, stations);
  every(30, forecasts);
}

async function main() {
  const { env } = process,
    port = Number(env.PORT ?? 4180);
  const series = makeSeries(JSON.parse(fs.readFileSync(path.join(DATA, 'tides.json')))),
    store = openStore(env.DB ?? path.join(DATA, 'fish.db')),
    book = openBook(env.BOOK_DB ?? path.join(DATA, 'book.db')),
    records = openRecords(env.CATCH_DB ?? path.join(DATA, 'catches.db')),
    weather = makeWeather(undefined, 4000),
    live = await openFeed();
  createApp({ store, weather, records, book, finder: openFishHelper() }).listen(
    port,
    env.PHONE ? '0.0.0.0' : '127.0.0.1',
    () =>
      console.log(`SG Reel-Time is on http://localhost:${port}${env.PHONE ? ' and open to your Wi-Fi' : ''}`),
  );
  startTimers({ weather, jobs: makeForecastJobs({ store, weather, series, live }) });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
