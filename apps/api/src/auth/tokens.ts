import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'cruxbook_session';

/** 256 bits of randomness, URL-safe. Only its SHA-256 is stored. */
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
