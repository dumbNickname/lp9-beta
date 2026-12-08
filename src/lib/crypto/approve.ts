import { base64ToBytes, bytesToBase64, exportKeyRaw, importKeyRaw, uuidBytes } from "~/lib/crypto/aes";

// Unlock by approval (PRD-61, D-61.3). Asking device B commits to
// H(pkB || nonce); approver A posts pkA; B reveals pkB and nonce. Both
// show a code over (request id, requester, scope, pkB, pkA, nonce), so
// neither side nor the server can pick a key, or relabel who asks for
// what, to make codes match. A seals keys with
// ECDH(A, pkB); B opens only with the pkA it saw before showing the code.

export const APPROVE_HKDF_INFO = "endeary-approve-v1";
const CODE_LABEL = "endeary-code-v1";
export const PUBKEY_BYTES = 65;
export const NONCE_BYTES = 16;
const IV_BYTES = 12;
const ECDH = { name: "ECDH", namedCurve: "P-256" } as const;

const utf8 = (s: string) => new TextEncoder().encode(s);
const aad = (requestId: string) => utf8(`approve:${requestId}`);

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const sha256 = async (b: Uint8Array) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource));

// Private part is not extractable; it may sit in IndexedDB while the
// request is open.
export function requestKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(ECDH, false, ["deriveBits"]) as Promise<CryptoKeyPair>;
}

export async function publicKeyBytes(key: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey("raw", key));
}

export const newNonce = () => crypto.getRandomValues(new Uint8Array(NONCE_BYTES));

// The server checks the reveal with sha256(pubkey || nonce) too.
export const commitment = (pubkey: Uint8Array, nonce: Uint8Array) => sha256(concat(pubkey, nonce));

export async function commitmentMatches(c: Uint8Array, pubkey: Uint8Array, nonce: Uint8Array): Promise<boolean> {
  const d = await commitment(pubkey, nonce);
  return c.length === d.length && c.every((v, i) => v === d[i]);
}

export interface CodeInput {
  requestId: string;
  requester: string;
  // Pair id for a partner request, null for own devices.
  relId: string | null;
  devicePubkey: Uint8Array;
  responderPubkey: Uint8Array;
  nonce: Uint8Array;
}

// Ids are uuids (no "/"), keys fixed length: the join is unambiguous.
const bound = (c: Omit<CodeInput, "nonce">) =>
  concat(
    uuidBytes(c.requestId),
    utf8(`${c.requester}/${c.relId ?? "own"}/`),
    c.devicePubkey,
    c.responderPubkey,
  );

// Four indexes into the 64 code icons (24 bits).
export async function requestCode(c: CodeInput): Promise<number[]> {
  const h = await sha256(concat(utf8(CODE_LABEL), bound(c), c.nonce));
  const bits = (h[0]! << 16) | (h[1]! << 8) | h[2]!;
  return [18, 12, 6, 0].map((s) => (bits >> s) & 63);
}

async function sessionKey(priv: CryptoKey, peer: Uint8Array, c: Omit<CodeInput, "nonce">): Promise<CryptoKey> {
  if (peer.length !== PUBKEY_BYTES) throw new Error("bad public key");
  const pub = await crypto.subtle.importKey("raw", peer as BufferSource, ECDH, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256);
  const material = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  const info = concat(utf8(APPROVE_HKDF_INFO), bound(c));
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: uuidBytes(c.requestId) as BufferSource, info: info as BufferSource },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export interface ApprovalKeys {
  pairs: Map<string, CryptoKey>;
  vault: CryptoKey | null;
}

interface Wire {
  pairs: Record<string, string>;
  vault?: string;
}

// Approver side, with the key pair it posted at begin.
export async function sealApproval(
  c: Omit<CodeInput, "nonce">,
  responderPrivate: CryptoKey,
  keys: ApprovalKeys,
): Promise<Uint8Array> {
  const key = await sessionKey(responderPrivate, c.devicePubkey, c);
  const wire: Wire = { pairs: {} };
  for (const [id, k] of keys.pairs) wire.pairs[id] = bytesToBase64(await exportKeyRaw(k));
  if (keys.vault) wire.vault = bytesToBase64(await exportKeyRaw(keys.vault));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad(c.requestId) },
    key,
    utf8(JSON.stringify(wire)),
  );
  return concat(iv, new Uint8Array(ct));
}

// Asking side. Throws on a wrong key, a tampered payload or another
// request's payload.
export async function openApproval(
  c: Omit<CodeInput, "nonce">,
  devicePrivate: CryptoKey,
  sealed: Uint8Array,
): Promise<ApprovalKeys> {
  const key = await sessionKey(devicePrivate, c.responderPubkey, c);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: sealed.slice(0, IV_BYTES), additionalData: aad(c.requestId) },
    key,
    sealed.slice(IV_BYTES),
  );
  const wire = JSON.parse(new TextDecoder().decode(plain)) as Wire;
  const pairs = new Map<string, CryptoKey>();
  for (const [id, b64] of Object.entries(wire.pairs ?? {})) pairs.set(id, await importKeyRaw(base64ToBytes(b64)));
  return { pairs, vault: wire.vault ? await importKeyRaw(base64ToBytes(wire.vault)) : null };
}
