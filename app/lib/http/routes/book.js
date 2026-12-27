// /api/book, /api/board and /api/identify: people's own catch books.
import { fail, need } from '../errors.js';
import { readJson } from '../body.js';
import { readPhoto } from '../../book.js';

const NO_GUESS = { ready: false, guesses: [] };
const PHOTO_BODY = 700000;

export const isBookPath = (p) =>
  ['/api/board', '/api/identify', '/api/book'].includes(p) || p.startsWith('/api/book/');

export async function bookRoutes({ req, path, book, finder, google, limit, now }) {
  const { method } = req,
    code = req.headers['x-book'],
    id = Number(path.split('/').at(-1));
  const open = () => {
    const mine = book.mine(code);
    if (mine) return mine;
    limit(req, 'open', 30);
    throw fail(401, 'That book could not be opened. Check the code.');
  };

  if (method === 'GET') {
    if (path === '/api/board') return { body: book.board(now()) };
    if (path === '/api/book') return { body: open() };
    if (path.startsWith('/api/book/photo/')) {
      const photo = book.photo(code, id);
      need(photo, 'Not found', 404);
      return { body: photo, type: 'image/jpeg', cache: 'private, max-age=86400' };
    }
  }
  need(['POST', 'PUT', 'DELETE'].includes(method), 'Not found', 404);

  const body = await readJson(req, PHOTO_BODY),
    route = `${method} ${path}`;
  if (route === 'POST /api/identify') {
    limit(req, 'guess', 40);
    const photo = readPhoto(body.photo);
    return { body: finder ? await finder.guess(photo) : NO_GUESS };
  }
  if (route === 'POST /api/book/start') {
    limit(req, 'start', 6);
    return { status: 201, body: { code: book.start(body, now()) } };
  }
  if (route === 'POST /api/book/google') {
    limit(req, 'google', 30);
    const id = await google(body.credential);
    return { body: book.google(code, id, { join: body.join, swap: body.swap === true }, now()) };
  }

  open();
  if (route === 'POST /api/book/signout') {
    book.signOut(code);
    return { body: { signedOut: true } };
  }
  if (route === 'DELETE /api/book') return { body: { deleted: book.erase(code) } };
  if (route === 'POST /api/book/catches') {
    book.add(code, body, now());
    return { status: 201, body: book.mine(code) };
  }
  const oneCatch = /^\/api\/book\/catches\/\d+$/.test(path);
  if (route === 'PUT /api/book') book.settings(code, body);
  else if (oneCatch && method === 'PUT') book.edit(code, id, body, now());
  else if (oneCatch && method === 'DELETE') book.remove(code, id);
  else throw fail(404, 'Not found');
  return { body: book.mine(code) };
}
