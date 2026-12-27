// Pages, scripts, pictures and data files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUBLIC = path.join(ROOT, 'public');
export const DATA = path.join(ROOT, 'data');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
};
const PAGES = { '/': 'index.html', '/add': 'add.html', '/posts': 'posts.html', '/terms': 'terms.html' };
const DATA_FILES = ['/tides.json', '/caught.json', '/targets.json'];

function locate(pathname) {
  if (DATA_FILES.includes(pathname)) return path.join(DATA, pathname);
  const file = path.join(PUBLIC, PAGES[pathname] ?? pathname);
  return file.startsWith(PUBLIC + path.sep) ? file : null; // nothing outside the public folder
}

export function findFile(pathname) {
  const file = locate(pathname);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  return { body: fs.readFileSync(file), type: TYPES[path.extname(file)] ?? 'application/octet-stream' };
}
