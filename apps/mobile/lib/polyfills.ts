// WebCrypto polyfill for Hermes: supabase-js needs `crypto.subtle.digest('SHA-256', …)` to use
// the S256 PKCE code-challenge method for OAuth, and `crypto.getRandomValues` for the verifier.
// Without this it logs "WebCrypto API is not supported" and falls back to the plain method.
// Web already has a native implementation, so this only fills in what is missing.
import { CryptoDigestAlgorithm, digest, getRandomValues, randomUUID } from 'expo-crypto';

type SubtleLike = { digest: (algorithm: string | { name: string }, data: BufferSource) => Promise<ArrayBuffer> };
type CryptoLike = { subtle?: SubtleLike; getRandomValues?: typeof getRandomValues; randomUUID?: () => string };

const g = globalThis as unknown as { crypto?: CryptoLike };

function toBytes(data: BufferSource): Uint8Array<ArrayBuffer> {
  const view = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  // Copy into a fresh ArrayBuffer-backed array (expo-crypto rejects SharedArrayBuffer-typed views).
  const out = new Uint8Array(view.byteLength);
  out.set(view);
  return out;
}

function algorithmFor(algorithm: string | { name: string }): CryptoDigestAlgorithm {
  const name = (typeof algorithm === 'string' ? algorithm : algorithm.name).toUpperCase();
  switch (name) {
    case 'SHA-1':
      return CryptoDigestAlgorithm.SHA1;
    case 'SHA-256':
      return CryptoDigestAlgorithm.SHA256;
    case 'SHA-384':
      return CryptoDigestAlgorithm.SHA384;
    case 'SHA-512':
      return CryptoDigestAlgorithm.SHA512;
    default:
      throw new Error(`Unsupported digest algorithm: ${name}`);
  }
}

export function installWebCryptoPolyfill() {
  const existing: CryptoLike = g.crypto ?? {};
  if (!existing.getRandomValues) existing.getRandomValues = getRandomValues;
  if (!existing.randomUUID) existing.randomUUID = randomUUID;
  if (!existing.subtle) {
    existing.subtle = {
      digest: (algorithm, data) => digest(algorithmFor(algorithm), toBytes(data)),
    };
  }
  if (!g.crypto) {
    try {
      Object.defineProperty(globalThis, 'crypto', { value: existing, configurable: true, writable: true });
    } catch {
      g.crypto = existing;
    }
  }
}

installWebCryptoPolyfill();
