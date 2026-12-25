import { hash, verify } from '@node-rs/argon2';

// Argon2id with the library defaults (memory 19 MiB, 2 passes), the OWASP-recommended baseline.
export const hashPassword = (password: string) => hash(password);

export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}

/** A real hash to verify against when the email is unknown, so timing does not leak accounts. */
let dummy: Promise<string> | undefined;
export const dummyHash = () => (dummy ??= hash('not-a-real-password-cruxbook'));
