// Password hashing with PBKDF2 (WebCrypto). Client-side demo auth — this keeps
// plaintext passwords out of localStorage. Note: client-side auth can never be
// truly secure; for production use a real provider (see README "Limitations").

const ITERATIONS = 150_000;
const HASH_BYTES = 32;

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    HASH_BYTES * 8,
  );
  return toHex(bits);
}

export type PasswordRecord = {
  hash: string;
  salt: string;
  iterations: number;
};

export async function hashPassword(password: string): Promise<PasswordRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, ITERATIONS);
  return { hash, salt: toHex(salt.buffer), iterations: ITERATIONS };
}

export async function verifyPassword(password: string, rec: PasswordRecord): Promise<boolean> {
  const hash = await derive(password, fromHex(rec.salt), rec.iterations);
  // Constant-time comparison
  if (hash.length !== rec.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ rec.hash.charCodeAt(i);
  return diff === 0;
}
