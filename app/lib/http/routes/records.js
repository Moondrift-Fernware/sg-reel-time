// /api/records and /api/posts: catch records added by hand. Home network only.
import { fail, need } from '../errors.js';
import { readJson } from '../body.js';
import { checkUpload } from '../../catch/upload.js';
import { readPosts, checkPosts } from '../../catch/posts.js';

const RECORD_PATHS = ['/api/records', '/api/posts', '/api/posts/read'];
const MAX_BODY = 100000;

export const isRecordPath = (p) => RECORD_PATHS.includes(p);

const isPostId = (x) => typeof x === 'string' && x.startsWith('social:');

export async function recordRoutes({ req, path, records, now }) {
  need(['POST', 'DELETE'].includes(req.method), 'Not found', 404);
  const body = await readJson(req, MAX_BODY);

  switch (`${req.method} ${path}`) {
    case 'POST /api/records':
      return { status: 201, body: records.add(checkUpload(body, now()), now()) };
    case 'DELETE /api/records':
      need(typeof body.code === 'string' && body.code.length >= 16, 'Enter your full delete code.');
      return { body: { deleted: records.deletePerson('photo:' + body.code) } };
    case 'POST /api/posts/read': // reading saves nothing
      need(typeof body.text === 'string' && body.text.trim(), 'Paste a post first.');
      return { body: { posts: readPosts(body.text, now()) } };
    case 'POST /api/posts': {
      const result = records.add(checkPosts(body, now()), now());
      return { status: 201, body: { ...result, added: result.added } }; // added is hidden from JSON otherwise
    }
    case 'DELETE /api/posts':
      need(
        Array.isArray(body.ids) && body.ids.length <= 400 && body.ids.every(isPostId),
        'Nothing to undo.',
      );
      return { body: { deleted: records.deleteRefs(body.ids) } };
    default:
      throw fail(404, 'Not found');
  }
}
