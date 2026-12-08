import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportKeyRaw, generateKey } from "~/lib/crypto/aes";
import { pairContext, passkeyContext, prfWrappingKey, sealKey } from "~/lib/crypto/vault";

const m = vi.hoisted(() => ({
  user: { id: "11111111-2222-3333-4444-555555555555", email: "a@example.com" } as { id: string; email?: string } | null,
  anonymous: false,
}));

vi.mock("~/lib/session", () => ({
  user: () => m.user,
  isAnonymous: () => m.anonymous,
}));

const data = vi.hoisted(() => ({
  getVault: vi.fn(),
  addVaultPasskey: vi.fn(),
  touchVaultPasskey: vi.fn(),
  putVaultPairKey: vi.fn(),
}));
vi.mock("~/lib/data/vault", () => data);

const pk = vi.hoisted(() => ({ createPasskey: vi.fn(), evaluatePrf: vi.fn() }));
vi.mock("~/lib/crypto/passkey", async (orig) => ({
  ...(await orig<typeof import("~/lib/crypto/passkey")>()),
  ...pk,
}));

const UID = "11111111-2222-3333-4444-555555555555";
const PRF = new Uint8Array(32).fill(9);

async function fresh() {
  const { IDBFactory } = await import("fake-indexeddb");
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  const ks = await import("~/lib/crypto/keystore");
  const store = await import("~/lib/stores/vault");
  return { ks, store };
}

const snap = (passkeys: unknown[] = [], pairs: [string, Uint8Array][] = []) => ({
  passkeys,
  pairKeys: new Map(pairs),
});

beforeEach(() => {
  m.user = { id: UID, email: "a@example.com" };
  m.anonymous = false;
  for (const f of [...Object.values(data), ...Object.values(pk)]) f.mockReset();
  data.touchVaultPasskey.mockResolvedValue(undefined);
  data.putVaultPairKey.mockResolvedValue(undefined);
  data.addVaultPasskey.mockResolvedValue(undefined);
});

describe("stores/vault (PRD-60)", () => {
  it("anonymous users stay off and never read the vault", async () => {
    m.anonymous = true;
    const { store } = await fresh();
    await store.syncVault(["rel1"]);
    expect(store.vaultStatus()).toBe("off");
    expect(data.getVault).not.toHaveBeenCalled();
  });

  it("no passkey yet: status none, counts held keys", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    data.getVault.mockResolvedValue(snap());
    await store.syncVault(["rel1", "rel2"]);
    expect(store.vaultStatus()).toBe("none");
    expect(store.heldKeys()).toBe(1);
    expect(store.missingKeys()).toBe(1);
  });

  it("vault exists but no vault key here: locked, nothing uploaded", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    data.getVault.mockResolvedValue(snap([{ credentialId: "c", salt: new Uint8Array(32), wrappedVaultKey: new Uint8Array(60) }]));
    await store.syncVault(["rel1"]);
    expect(store.vaultStatus()).toBe("locked");
    expect(data.putVaultPairKey).not.toHaveBeenCalled();
  });

  it("with the vault key: pushes missing wraps, pulls missing keys", async () => {
    const { ks, store } = await fresh();
    const vaultKey = await generateKey();
    await ks.putVaultKey(UID, vaultKey);
    const mine = await generateKey();
    await ks.putKey("relHere", mine);
    const remote = await generateKey();
    data.getVault.mockResolvedValue(
      snap([{ credentialId: "c" }], [["relThere", await sealKey(remote, vaultKey, pairContext(UID, "relThere"))]]),
    );
    const tick = store.keysTick();
    await store.syncVault(["relHere", "relThere"]);
    expect(store.vaultStatus()).toBe("ready");
    expect(await exportKeyRaw((await ks.getKey("relThere"))!)).toEqual(await exportKeyRaw(remote));
    expect(store.keysTick()).toBe(tick + 1);
    expect(data.putVaultPairKey).toHaveBeenCalledTimes(1);
    const [relId, blob] = data.putVaultPairKey.mock.calls[0]!;
    expect(relId).toBe("relHere");
    expect(blob).toHaveLength(60);
  });

  it("set up: wraps a new vault key, payload holds no raw key or PRF output", async () => {
    const { ks, store } = await fresh();
    const pairKey = await generateKey();
    await ks.putKey("rel1", pairKey);
    data.getVault.mockResolvedValue(snap());
    pk.createPasskey.mockResolvedValue({ credentialId: "credA", prf: PRF });
    await store.syncVault(["rel1"]);
    data.getVault.mockResolvedValueOnce(snap()).mockResolvedValue(snap([{ credentialId: "credA" }]));
    await store.setUpPasskey();

    const opts = pk.createPasskey.mock.calls[0]![0];
    expect(opts.userName).toBe("a@example.com");
    expect(opts.salt).toHaveLength(32);
    const [cred, salt, wrapped, label, first] = data.addVaultPasskey.mock.calls[0]!;
    expect(first).toBe(true);
    expect(cred).toBe("credA");
    expect(salt).toBe(opts.salt);
    expect(wrapped).toHaveLength(60);
    expect(typeof label).toBe("string");
    const vaultKey = (await ks.getVaultKey(UID))!;
    const rawVault = await exportKeyRaw(vaultKey);
    const flat = JSON.stringify([...data.addVaultPasskey.mock.calls, ...data.putVaultPairKey.mock.calls].flat().map((x) => (x instanceof Uint8Array ? Array.from(x) : x)));
    for (const secret of [rawVault, PRF, await exportKeyRaw(pairKey)]) {
      expect(flat).not.toContain(Array.from(secret).join(","));
    }
    expect(data.putVaultPairKey).toHaveBeenCalledWith("rel1", expect.any(Uint8Array));
    expect(store.vaultStatus()).toBe("ready");
  });

  it("set up refuses when a vault exists elsewhere and this device lacks its key", async () => {
    const { store } = await fresh();
    data.getVault.mockResolvedValue(snap([{ credentialId: "c" }]));
    await expect(store.setUpPasskey()).rejects.toMatchObject({ reason: "vault_exists" });
    expect(pk.createPasskey).not.toHaveBeenCalled();
    expect(store.vaultStatus()).toBe("locked");
  });

  it("set up loses the first-vault race: vault_exists, local key not kept", async () => {
    const { ks, store } = await fresh();
    data.getVault.mockResolvedValueOnce(snap()).mockResolvedValue(snap([{ credentialId: "other" }]));
    pk.createPasskey.mockResolvedValue({ credentialId: "credA", prf: PRF });
    data.addVaultPasskey.mockRejectedValue({ message: "vault exists" });
    await expect(store.setUpPasskey()).rejects.toMatchObject({ reason: "vault_exists" });
    expect(await ks.getVaultKey(UID)).toBeNull();
    expect(store.vaultStatus()).toBe("locked");
  });

  it("set up without PRF writes no vault rows", async () => {
    const { store } = await fresh();
    data.getVault.mockResolvedValue(snap());
    const { PasskeyError } = await import("~/lib/crypto/passkey");
    pk.createPasskey.mockRejectedValue(new PasskeyError("no_prf"));
    await expect(store.setUpPasskey()).rejects.toMatchObject({ reason: "no_prf" });
    expect(data.addVaultPasskey).not.toHaveBeenCalled();
    expect(data.putVaultPairKey).not.toHaveBeenCalled();
  });

  it("overlapping syncs: a pulled key still bumps the tick", async () => {
    const { ks, store } = await fresh();
    const vaultKey = await generateKey();
    await ks.putVaultKey(UID, vaultKey);
    const wrapped = await sealKey(await generateKey(), vaultKey, pairContext(UID, "rel1"));
    data.getVault.mockResolvedValue(snap([{ credentialId: "c" }], [["rel1", wrapped]]));
    const tick = store.keysTick();
    await Promise.all([store.syncVault(["rel1"]), store.syncVault(["rel1"])]);
    expect(await ks.getKey("rel1")).not.toBeNull();
    expect(store.keysTick()).toBeGreaterThan(tick);
  });

  it("user switch mid-sync: no key written for the old user", async () => {
    const { ks, store } = await fresh();
    const vaultKey = await generateKey();
    await ks.putVaultKey(UID, vaultKey);
    const wrapped = await sealKey(await generateKey(), vaultKey, pairContext(UID, "rel1"));
    let release!: () => void;
    data.getVault.mockImplementation(
      () => new Promise((r) => (release = () => r(snap([{ credentialId: "c" }], [["rel1", wrapped]])))),
    );
    const run = store.syncVault(["rel1"]);
    await vi.waitFor(() => expect(release).toBeTypeOf("function"));
    m.user = { id: "99999999-2222-3333-4444-555555555555" };
    release();
    await run;
    expect(await ks.getKey("rel1")).toBeNull();
  });

  it("unlock with no passkeys on the account never opens a prompt", async () => {
    const { store } = await fresh();
    data.getVault.mockResolvedValue(snap());
    await expect(store.unlockWithPasskey()).rejects.toMatchObject({ reason: "failed" });
    expect(pk.evaluatePrf).not.toHaveBeenCalled();
  });

  it("unlock: right passkey stores the vault key and pulls pair keys", async () => {
    const { ks, store } = await fresh();
    const vaultKey = await generateKey();
    const pairKey = await generateKey();
    const salt = new Uint8Array(32).fill(4);
    const row = {
      credentialId: "credA",
      salt,
      wrappedVaultKey: await sealKey(vaultKey, await prfWrappingKey(PRF), passkeyContext(UID, "credA")),
    };
    data.getVault.mockResolvedValue(snap([row], [["rel1", await sealKey(pairKey, vaultKey, pairContext(UID, "rel1"))]]));
    pk.evaluatePrf.mockResolvedValue({ credentialId: "credA", prf: PRF });
    await store.syncVault(["rel1"]);
    expect(store.vaultStatus()).toBe("locked");
    await store.unlockWithPasskey();
    expect(pk.evaluatePrf).toHaveBeenCalledWith([{ credentialId: "credA", salt }]);
    expect(await ks.getKey("rel1")).not.toBeNull();
    expect(store.vaultStatus()).toBe("ready");
    expect(store.missingKeys()).toBe(0);
    expect(data.touchVaultPasskey).toHaveBeenCalledWith("credA");
  });

  it("unlock: another passkey's output fails with wrong and stores nothing", async () => {
    const { ks, store } = await fresh();
    const row = {
      credentialId: "credA",
      salt: new Uint8Array(32),
      wrappedVaultKey: await sealKey(await generateKey(), await prfWrappingKey(PRF), passkeyContext(UID, "credA")),
    };
    data.getVault.mockResolvedValue(snap([row]));
    pk.evaluatePrf.mockResolvedValue({ credentialId: "credA", prf: new Uint8Array(32).fill(1) });
    await expect(store.unlockWithPasskey()).rejects.toMatchObject({ reason: "wrong" });
    expect(await ks.getVaultKey(UID)).toBeNull();
    pk.evaluatePrf.mockResolvedValue({ credentialId: "unknown", prf: PRF });
    await expect(store.unlockWithPasskey()).rejects.toMatchObject({ reason: "wrong" });
  });

  it("platform labels", async () => {
    const { store } = await fresh();
    expect(store.platformLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe("iPhone");
    expect(store.platformLabel("Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36")).toBe("Chrome on Windows");
    expect(store.platformLabel("Mozilla/5.0 (Linux; Android 15) Chrome/130.0 Mobile Safari/537.36")).toBe("Chrome on Android");
    expect(store.platformLabel("")).toBe("Passkey");
  });
});
