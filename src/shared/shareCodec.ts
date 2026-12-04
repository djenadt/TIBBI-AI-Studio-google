/**
 * TIBBI share codec — serverless, encrypted hand-off between the TIBBI family
 * app and TIBBI Pro (doctor app).
 *
 * Format: TIBBI1.<kind><z|j>.<salt>.<iv>.<ciphertext>  (all base64url)
 *  - payload JSON is deflate-compressed when CompressionStream exists (z)
 *  - AES-GCM 256, key derived with PBKDF2-SHA256 from the short access code
 *  - expiry is stored inside the encrypted payload and checked on decode
 *
 * Limits (stated in the UI): without a server a token cannot be revoked
 * before it expires, and the access code is the only secret.
 */

export type ShareKind = 'P' | 'R'; // P = patient record, R = prescription (ordonnance)

export interface ShareEnvelope<T> {
  v: 1;
  kind: ShareKind;
  exp: number; // epoch ms
  data: T;
}

const PREFIX = 'TIBBI1';
const PBKDF2_ITERATIONS = 150_000;

function toB64url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function streamBytes(input: Uint8Array, stream: { readable: ReadableStream<any>; writable: WritableStream<any> }): Promise<Uint8Array> {
  const res = new Response(new Blob([input as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

const canCompress = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

/** Codes are case/space/dash-insensitive so they can be read aloud or typed on a phone. */
export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/[\s-]/g, '');
}

async function deriveKey(secret: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L

/** 8-char code from a CSPRNG, shown as XXXX-XXXX (~39 bits). */
export function generateAccessCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let s = '';
  for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export async function encodeShare<T>(kind: ShareKind, data: T, code: string, ttlMs: number, now = Date.now()): Promise<string> {
  const env: ShareEnvelope<T> = { v: 1, kind, exp: now + ttlMs, data };
  let plain: Uint8Array = new TextEncoder().encode(JSON.stringify(env));
  const flag = canCompress ? 'z' : 'j';
  if (canCompress) plain = await streamBytes(plain, new CompressionStream('deflate-raw'));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(normalizeCode(code), salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain as BufferSource));
  return [PREFIX, kind + flag, toB64url(salt), toB64url(iv), toB64url(ct)].join('.');
}

export type DecodeError = 'format' | 'code' | 'expired' | 'kind';

export class ShareDecodeError extends Error {
  constructor(public reason: DecodeError) {
    super(reason);
  }
}

/** Accepts a raw token or any text/link containing one. */
export function extractToken(text: string): string | null {
  const m = text.match(/TIBBI1\.[PR][zj]\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
  return m ? m[0] : null;
}

export async function decodeShare<T>(tokenOrText: string, code: string, expectedKind?: ShareKind, now = Date.now()): Promise<ShareEnvelope<T>> {
  const token = extractToken(tokenOrText);
  if (!token) throw new ShareDecodeError('format');
  const [, kf, saltS, ivS, ctS] = token.split('.');
  const kind = kf[0] as ShareKind;
  if (expectedKind && kind !== expectedKind) throw new ShareDecodeError('kind');
  let plain: Uint8Array;
  try {
    const key = await deriveKey(normalizeCode(code), fromB64url(saltS));
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(ivS) as BufferSource }, key, fromB64url(ctS) as BufferSource));
  } catch {
    throw new ShareDecodeError('code');
  }
  let env: ShareEnvelope<T>;
  try {
    if (kf[1] === 'z') plain = await streamBytes(plain, new DecompressionStream('deflate-raw'));
    env = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new ShareDecodeError('format');
  }
  if (env.exp <= now) throw new ShareDecodeError('expired');
  return env;
}

/* ---------- Encrypted local vault (PIN-protected storage) ---------- */

export interface Vault {
  enc: true;
  salt: string;
  iv: string;
  ct: string;
}

export async function sealVault(json: string, pin: string): Promise<Vault> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json)));
  return { enc: true, salt: toB64url(salt), iv: toB64url(iv), ct: toB64url(ct) };
}

export async function openVault(v: Vault, pin: string): Promise<string> {
  try {
    const key = await deriveKey(pin, fromB64url(v.salt));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(v.iv) as BufferSource }, key, fromB64url(v.ct) as BufferSource);
    return new TextDecoder().decode(plain);
  } catch {
    throw new ShareDecodeError('code');
  }
}
