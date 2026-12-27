// Checks a "Continue with Google" answer really came from Google, was made for this app and is still fresh.
// Only the account number is passed on. The name and email in it are never used or kept.
import { createPublicKey, verify } from 'node:crypto';
import { GOOGLE_ID } from '../public/signin.js';
import { fail, need } from './http/errors.js';

const KEYS = 'https://www.googleapis.com/oauth2/v3/certs',
  HOUR = 3600e3,
  MIN = 60e3,
  NO = 'Google sign-in did not work. Try again.';

async function getKeys() {
  const r = await fetch(KEYS, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Google keys: HTTP ${r.status}`);
  return r.json();
}
const read = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

export function makeGoogle({ aud = GOOGLE_ID, get = getKeys, now = Date.now } = {}) {
  let keys = [],
    gotAt = -Infinity;
  const keyFor = async (kid) => {
    const known = () => keys.find((k) => k.kid === kid),
      age = now() - gotAt;
    if (age > HOUR || (!known() && age > MIN)) {
      try {
        keys = (await get()).keys;
        gotAt = now();
      } catch (e) {
        console.error(e);
        if (!known()) throw fail(503, "Google can't be reached right now. Try again soon.");
      }
    }
    return known();
  };
  return async function check(credential) {
    need(typeof credential === 'string' && credential.length < 5000, NO, 401);
    const [head, body, signature, extra] = credential.split('.');
    let h, b;
    try {
      h = read(head);
      b = read(body);
    } catch {
      throw fail(401, NO);
    }
    need(signature && extra === undefined && h?.alg === 'RS256' && b, NO, 401);
    const jwk = await keyFor(h.kid);
    need(jwk, NO, 401);
    const real = verify(
      'RSA-SHA256',
      Buffer.from(`${head}.${body}`),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(signature, 'base64url'),
    );
    need(
      real &&
        b.aud === aud &&
        ['https://accounts.google.com', 'accounts.google.com'].includes(b.iss) &&
        b.exp * 1000 > now() &&
        typeof b.sub === 'string' &&
        b.sub,
      NO,
      401,
    );
    return b.sub;
  };
}
