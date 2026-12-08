import { describe, expect, it } from "vitest";
import { decrypt, encrypt, exportKeyRaw, generateKey } from "~/lib/crypto/aes";
import {
  VAULT_HKDF_INFO,
  openKey,
  pairContext,
  passkeyContext,
  PRF_SALT_BYTES,
  prfWrappingKey,
  sealKey,
  WRAP_BYTES,
} from "~/lib/crypto/vault";

const prf = (fill: number) => new Uint8Array(32).fill(fill);

describe("crypto/vault (PRD-60)", () => {
  it("pins the HKDF info and sizes", () => {
    expect(VAULT_HKDF_INFO).toBe("endeary-vault-v1");
    expect(PRF_SALT_BYTES).toBe(32);
    expect(WRAP_BYTES).toBe(60);
  });

  it("derives the same wrapping key from the same PRF output", async () => {
    const vaultKey = await generateKey();
    const ctx = passkeyContext("u1", "cred1");
    const blob = await sealKey(vaultKey, await prfWrappingKey(prf(7)), ctx);
    expect(blob.length).toBe(WRAP_BYTES);
    const back = await openKey(blob, await prfWrappingKey(prf(7)), ctx);
    expect(await exportKeyRaw(back)).toEqual(await exportKeyRaw(vaultKey));
  });

  it("wraps a pair key that still decrypts notes after unwrap", async () => {
    const vaultKey = await generateKey();
    const pairKey = await generateKey();
    const note = await encrypt(pairKey, "thank you");
    const ctx = pairContext("u1", "rel1");
    const back = await openKey(await sealKey(pairKey, vaultKey, ctx), vaultKey, ctx);
    expect(await decrypt(back, note.ciphertext, note.iv)).toBe("thank you");
  });

  it("never stores the raw key bytes in the blob", async () => {
    const key = await generateKey();
    const raw = await exportKeyRaw(key);
    const blob = await sealKey(key, await prfWrappingKey(prf(1)), "ctx");
    const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    expect(hex(blob)).not.toContain(hex(raw));
  });

  it("rejects another PRF output, a tampered blob, a moved blob and a bad size", async () => {
    const key = await generateKey();
    const wk = await prfWrappingKey(prf(2));
    const blob = await sealKey(key, wk, pairContext("u1", "relA"));
    await expect(openKey(blob, await prfWrappingKey(prf(3)), pairContext("u1", "relA"))).rejects.toThrow();
    const bad = blob.slice();
    bad[30] = bad[30]! ^ 1;
    await expect(openKey(bad, wk, pairContext("u1", "relA"))).rejects.toThrow();
    await expect(openKey(blob, wk, pairContext("u1", "relB"))).rejects.toThrow();
    await expect(openKey(blob, wk, pairContext("u2", "relA"))).rejects.toThrow();
    await expect(openKey(blob.slice(0, 59), wk, pairContext("u1", "relA"))).rejects.toThrow();
  });
});
