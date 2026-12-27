// Who is asking, and are they on the home network or the public internet?
import { fail } from './errors.js';

const HOUR = 3600e3;

// The catch records can only be changed from the home network. Cloudflare marks its visitors with headers,
// and everything that reaches a hosted copy is public.
export const isPublic = (req, hosted) =>
  hosted || req.headers['cf-ray'] != null || req.headers['cf-connecting-ip'] != null;

// Vercel sets x-real-ip itself. Anywhere else a visitor could make it up, so it is ignored there.
const addressOf = (req, hosted) =>
  (hosted ? req.headers['x-real-ip'] : req.headers['cf-connecting-ip']) ?? req.socket.remoteAddress;

// Counts tries per visitor per hour. The counts live in memory, so a hosted copy with several instances is looser.
export function makeLimiter({ hosted, now }) {
  const uses = new Map();
  return (req, what, max) => {
    const key = `${what}|${Math.floor(now() / HOUR)}|${addressOf(req, hosted)}`;
    if (uses.size > 5000) uses.clear();
    const count = (uses.get(key) ?? 0) + 1;
    uses.set(key, count);
    if (count > max) throw fail(429, 'Too many tries. Wait a while and try again.');
  };
}
