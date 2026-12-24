import { createHash, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';

const MIN_LENGTH = 12;

const digest = (value: string) => createHash('sha256').update(value).digest();

// Admin requests send the password in a header. Access stays off until
// ADMIN_PASSWORD is set on the server to at least 12 characters.
export function isAdmin(req: NextRequest): boolean {
  const expected = process.env.ADMIN_PASSWORD ?? '';
  if (expected.length < MIN_LENGTH) return false;
  return timingSafeEqual(digest(req.headers.get('x-admin-password') ?? ''), digest(expected));
}
