// Look after the leaderboard. node tools/book.mjs            lists books
// node tools/book.mjs hide 3          takes book 3 off the leaderboard     node tools/book.mjs rename 3 "Angler 3"
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBook } from '../lib/book.js';
const b = openBook(
    process.env.BOOK_DB ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'book.db'),
  ),
  [, , what, id, name] = process.argv;
if (what === 'hide') console.log(b.hide(+id) ? 'hidden' : 'not found');
else if (what === 'rename' && name) console.log(b.rename(+id, name) ? 'renamed' : 'not found');
else console.table(b.list().map((x) => ({ ...x })));
b.close();
