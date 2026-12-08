import { describe, expect, it } from "vitest";
import { decrypt, encrypt, exportKeyRaw, generateKey, uuidBytes } from "~/lib/crypto/aes";
import {
  APPROVE_HKDF_INFO,
  commitment,
  commitmentMatches,
  newNonce,
  NONCE_BYTES,
  openApproval,
  publicKeyBytes,
  PUBKEY_BYTES,
  requestCode,
  requestKeyPair,
  sealApproval,
} from "~/lib/crypto/approve";
import { CODE_ICONS } from "~/lib/codeIcons";

const REQ = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0";
const OTHER = "11111111-2222-3333-4444-555555555555";
const USER = "aaaaaaaa-2222-3333-4444-555555555555";
const REL = "bbbbbbbb-2222-3333-4444-555555555555";

async function sides() {
  const device = await requestKeyPair();
  const responder = await requestKeyPair();
  const c = {
    requestId: REQ,
    requester: USER,
    relId: null as string | null,
    devicePubkey: await publicKeyBytes(device.publicKey),
    responderPubkey: await publicKeyBytes(responder.publicKey),
  };
  return { device, responder, c };
}

describe("crypto/approve (PRD-61, D-61.3)", () => {
  it("pins the info string and sizes; private key not extractable", async () => {
    expect(APPROVE_HKDF_INFO).toBe("endeary-approve-v1");
    const pair = await requestKeyPair();
    expect((await publicKeyBytes(pair.publicKey)).length).toBe(PUBKEY_BYTES);
    expect(pair.privateKey.extractable).toBe(false);
    expect(newNonce().length).toBe(NONCE_BYTES);
  });

  it("commitment is SHA-256(pubkey || nonce) and binds both", async () => {
    const { c } = await sides();
    const nonce = newNonce();
    const com = await commitment(c.devicePubkey, nonce);
    const both = new Uint8Array([...c.devicePubkey, ...nonce]);
    expect(com).toEqual(new Uint8Array(await crypto.subtle.digest("SHA-256", both)));
    expect(await commitmentMatches(com, c.devicePubkey, nonce)).toBe(true);
    expect(await commitmentMatches(com, c.responderPubkey, nonce)).toBe(false);
    expect(await commitmentMatches(com, c.devicePubkey, newNonce())).toBe(false);
  });

  it("round trip: pair keys and vault key arrive intact", async () => {
    const { device, responder, c } = await sides();
    const k1 = await generateKey();
    const vault = await generateKey();
    const note = await encrypt(k1, "hi there");
    const sealed = await sealApproval(c, responder.privateKey, { pairs: new Map([["rel1", k1]]), vault });
    const got = await openApproval(c, device.privateKey, sealed);
    expect(await decrypt(got.pairs.get("rel1")!, note.ciphertext, note.iv)).toBe("hi there");
    expect(await exportKeyRaw(got.vault!)).toEqual(await exportKeyRaw(vault));
  });

  it("rejects tampering, another request, another device key, a swapped responder key", async () => {
    const { device, responder, c } = await sides();
    const sealed = await sealApproval(c, responder.privateKey, { pairs: new Map([["r", await generateKey()]]), vault: null });
    const bad = sealed.slice();
    bad[20] = bad[20]! ^ 1;
    await expect(openApproval(c, device.privateKey, bad)).rejects.toThrow();
    await expect(openApproval({ ...c, requestId: OTHER }, device.privateKey, sealed)).rejects.toThrow();
    await expect(openApproval(c, (await requestKeyPair()).privateKey, sealed)).rejects.toThrow();
    const mitm = await publicKeyBytes((await requestKeyPair()).publicKey);
    await expect(openApproval({ ...c, responderPubkey: mitm }, device.privateKey, sealed)).rejects.toThrow();
    await expect(openApproval({ ...c, responderPubkey: c.responderPubkey.slice(0, 64) }, device.privateKey, sealed)).rejects.toThrow();
    await expect(openApproval({ ...c, relId: REL }, device.privateKey, sealed)).rejects.toThrow();
    await expect(openApproval({ ...c, requester: OTHER }, device.privateKey, sealed)).rejects.toThrow();
  });

  it("the payload holds no raw key bytes", async () => {
    const { responder, c } = await sides();
    const k = await generateKey();
    const sealed = await sealApproval(c, responder.privateKey, { pairs: new Map([["r", k]]), vault: null });
    const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    expect(hex(sealed)).not.toContain(hex(await exportKeyRaw(k)));
  });

  it("code: 4 icons, stable, bound to id, both keys and nonce", async () => {
    const { c } = await sides();
    const nonce = newNonce();
    const code = await requestCode({ ...c, nonce });
    expect(code).toHaveLength(4);
    expect(code.every((i) => Number.isInteger(i) && i >= 0 && i < 64)).toBe(true);
    expect(await requestCode({ ...c, nonce })).toEqual(code);
    const other = await publicKeyBytes((await requestKeyPair()).publicKey);
    for (const changed of [
      { ...c, nonce, requestId: OTHER },
      { ...c, nonce, devicePubkey: other },
      { ...c, nonce, responderPubkey: other },
      { ...c, nonce: newNonce() },
      { ...c, nonce, relId: REL },
      { ...c, nonce, requester: OTHER },
    ]) {
      expect(await requestCode(changed)).not.toEqual(code);
    }
  });

  it("code: first 24 bits of SHA-256(label || id || requester/scope/ || pkB || pkA || nonce)", async () => {
    const devicePubkey = new Uint8Array(65).fill(4);
    const responderPubkey = new Uint8Array(65).fill(5);
    const nonce = new Uint8Array(16).fill(6);
    const input = new Uint8Array([
      ...new TextEncoder().encode("endeary-code-v1"),
      ...uuidBytes(REQ),
      ...new TextEncoder().encode(`${USER}/${REL}/`),
      ...devicePubkey,
      ...responderPubkey,
      ...nonce,
    ]);
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
    const bits = (h[0]! << 16) | (h[1]! << 8) | h[2]!;
    expect(await requestCode({ requestId: REQ, requester: USER, relId: REL, devicePubkey, responderPubkey, nonce })).toEqual([
      bits >> 18,
      (bits >> 12) & 63,
      (bits >> 6) & 63,
      bits & 63,
    ]);
  });

  it("64-icon set pinned: count, unique names, order", () => {
    expect(CODE_ICONS).toHaveLength(64);
    const names = CODE_ICONS.map(([n]) => n);
    expect(new Set(names).size).toBe(64);
    expect(names.slice(0, 4)).toEqual(["sun", "moon", "star", "cloud"]);
    expect(names.at(-1)).toBe("globe");
    for (const [, d] of CODE_ICONS) expect(d).toMatch(/^M/);
  });
});
