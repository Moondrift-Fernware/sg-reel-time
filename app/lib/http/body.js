// Reads a JSON request body, up to a size limit.
import { fail, need } from './errors.js';

function readText(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= max) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > max) reject(fail(413, 'Too long.'));
      else resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

export async function readJson(req, max = 20000) {
  need(String(req.headers['content-type']).startsWith('application/json'), 'Send JSON.', 415);
  const text = await readText(req, max);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw fail(400, 'Could not read that.');
  }
  need(body && typeof body === 'object', 'Could not read that.');
  return body;
}
