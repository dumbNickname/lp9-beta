import { exportKeyRaw, importKeyRaw } from "~/lib/crypto/aes";

// Passkey key vault (PRD-60, D-60.2). One vault key per account wraps
// every pair key; each passkey's PRF output wraps the vault key. The
// server stores only salts and `iv || ciphertext` blobs.

export const PRF_SALT_BYTES = 32;
export const VAULT_HKDF_INFO = "endeary-vault-v1";
const IV_BYTES = 12;
// iv (12) + raw AES-256 key (32) + GCM tag (16).
export const WRAP_BYTES = 60;

const utf8 = (s: string) => new TextEncoder().encode(s);

// PRF output -> AES-GCM key via HKDF-SHA256 (empty salt; the PRF salt
// already makes the output unique per passkey wrap).
export async function prfWrappingKey(prfOutput: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", prfOutput, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: utf8(VAULT_HKDF_INFO) },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

// Binds each blob to where it belongs, so the server can't swap blobs
// between pairs or passkeys.
export const passkeyContext = (userId: string, credentialId: string) =>
  `passkey:${userId}:${credentialId}`;
export const pairContext = (userId: string, relationshipId: string) =>
  `pair:${userId}:${relationshipId}`;

export async function sealKey(key: CryptoKey, wrappingKey: CryptoKey, context: string): Promise<Uint8Array> {
  const raw = await exportKeyRaw(key);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8(context) }, wrappingKey, raw),
  );
  const blob = new Uint8Array(IV_BYTES + ct.length);
  blob.set(iv);
  blob.set(ct, IV_BYTES);
  return blob;
}

// Throws on a wrong key, a tampered blob or the wrong context.
export async function openKey(blob: Uint8Array, wrappingKey: CryptoKey, context: string): Promise<CryptoKey> {
  if (blob.length !== WRAP_BYTES) throw new Error("bad wrap size");
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.slice(0, IV_BYTES), additionalData: utf8(context) },
    wrappingKey,
    blob.slice(IV_BYTES),
  );
  return importKeyRaw(new Uint8Array(raw));
}
