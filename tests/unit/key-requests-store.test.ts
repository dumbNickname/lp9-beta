import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { base64ToBytes, encrypt, exportKeyRaw, generateKey } from "~/lib/crypto/aes";
import { commitment, newNonce, publicKeyBytes, requestCode, requestKeyPair, sealApproval, type ApprovalKeys } from "~/lib/crypto/approve";
import { pairContext, sealKey } from "~/lib/crypto/vault";

const ME = "11111111-2222-3333-4444-555555555555";
const PARTNER = "99999999-2222-3333-4444-555555555555";
const REQ_ID = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0";

const m = vi.hoisted(() => ({
  user: { id: "11111111-2222-3333-4444-555555555555" } as { id: string } | null,
  rels: [{ id: "rel1" }, { id: "rel2" }] as { id: string }[],
}));
vi.mock("~/lib/session", () => ({ user: () => m.user }));
vi.mock("~/lib/stores/relationship", () => ({ relationships: () => m.rels }));

const data = vi.hoisted(() => ({
  answerKeyRequest: vi.fn(),
  beginKeyRequest: vi.fn(),
  createKeyRequest: vi.fn(),
  denyKeyRequest: vi.fn(),
  finishKeyRequest: vi.fn(),
  getKeyRequest: vi.fn(),
  listLiveKeyRequests: vi.fn(),
  revealKeyRequest: vi.fn(),
  LIVE_STATUSES: ["open", "begun", "revealed"],
}));
vi.mock("~/lib/data/keyRequests", () => data);
const points = vi.hoisted(() => ({ latestPartnerNote: vi.fn() }));
vi.mock("~/lib/data/points", () => points);
const vaultData = vi.hoisted(() => ({ getVault: vi.fn() }));
vi.mock("~/lib/data/vault", () => vaultData);
const vaultStore = vi.hoisted(() => ({ keysArrived: vi.fn(), syncVault: vi.fn(), platformLabel: () => "Chrome on Linux" }));
vi.mock("~/lib/stores/vault", () => vaultStore);

async function fresh() {
  const { IDBFactory } = await import("fake-indexeddb");
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  return { ks: await import("~/lib/crypto/keystore"), store: await import("~/lib/stores/keyRequests") };
}
type Store = Awaited<ReturnType<typeof fresh>>["store"];

const row = (over: Record<string, unknown> = {}) => ({
  id: REQ_ID,
  requester: ME,
  relationshipId: null,
  commitment: new Uint8Array(32),
  deviceLabel: "Chrome on Android",
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  status: "open",
  responder: null,
  responderPubkey: null,
  devicePubkey: null,
  nonce: null,
  sealed: null,
  ...over,
});

beforeEach(() => {
  localStorage.clear();
  m.user = { id: ME };
  for (const f of Object.values(data)) if (typeof f === "function") f.mockReset();
  for (const f of [points.latestPartnerNote, vaultData.getVault, vaultStore.keysArrived, vaultStore.syncVault]) f.mockReset();
  data.createKeyRequest.mockResolvedValue(REQ_ID);
  data.finishKeyRequest.mockResolvedValue(undefined);
  data.revealKeyRequest.mockResolvedValue(undefined);
  points.latestPartnerNote.mockResolvedValue(null);
  vaultData.getVault.mockResolvedValue({ passkeys: [], pairKeys: new Map() });
});

const savedReq = () => JSON.parse(localStorage.getItem("key_request")!) as { pub: string; nonce: string };

// Asks, lets an approver begin, then answer with `keys`.
async function fullFlow(store: Store, relId: string | null, keys: () => Promise<ApprovalKeys>, responder = ME) {
  await store.askForKeys(relId);
  const appr = await requestKeyPair();
  const responderPubkey = await publicKeyBytes(appr.publicKey);
  data.getKeyRequest.mockResolvedValue(row({ relationshipId: relId, status: "begun", responder, responderPubkey }));
  await store.checkMyRequest();
  const s = savedReq();
  const c = { requestId: REQ_ID, requester: ME, relId, devicePubkey: base64ToBytes(s.pub), responderPubkey };
  const sealed = await sealApproval(c, appr.privateKey, await keys());
  data.getKeyRequest.mockResolvedValue(row({ relationshipId: relId, status: "answered", responder, responderPubkey, sealed }));
  await store.checkMyRequest();
  return { c, nonce: base64ToBytes(s.nonce) };
}

describe("stores/keyRequests asking side (PRD-61)", () => {
  it("ask posts only a commitment; private key stored; waiting without a code", async () => {
    const { ks, store } = await fresh();
    await store.askForKeys(null);
    const [rel, com, label] = data.createKeyRequest.mock.calls[0]!;
    expect(rel).toBeNull();
    expect(label).toBe("Chrome on Linux");
    const s = savedReq();
    expect(com).toEqual(await commitment(base64ToBytes(s.pub), base64ToBytes(s.nonce)));
    expect(await ks.getKey(`request:${REQ_ID}`)).not.toBeNull();
    expect(store.myRequest()).toMatchObject({ state: "waiting", code: null });
  });

  it("begun: reveals key and nonce, shows the code over both keys", async () => {
    const { store } = await fresh();
    await store.askForKeys(null);
    const resp = await publicKeyBytes((await requestKeyPair()).publicKey);
    data.getKeyRequest.mockResolvedValue(row({ status: "begun", responderPubkey: resp }));
    await store.checkMyRequest();
    const s = savedReq();
    expect(data.revealKeyRequest).toHaveBeenCalledWith(REQ_ID, base64ToBytes(s.pub), base64ToBytes(s.nonce));
    const code = await requestCode({ requestId: REQ_ID, requester: ME, relId: null, devicePubkey: base64ToBytes(s.pub), responderPubkey: resp, nonce: base64ToBytes(s.nonce) });
    expect(store.myRequest()).toMatchObject({ state: "comparing", code });
  });

  it("a responder key that changes after the code was shown fails the request", async () => {
    const { ks, store } = await fresh();
    await store.askForKeys(null);
    const a = await publicKeyBytes((await requestKeyPair()).publicKey);
    const b = await publicKeyBytes((await requestKeyPair()).publicKey);
    data.getKeyRequest.mockResolvedValue(row({ status: "begun", responderPubkey: a }));
    await store.checkMyRequest();
    data.getKeyRequest.mockResolvedValue(row({ status: "revealed", responderPubkey: b }));
    await store.checkMyRequest();
    expect(store.myRequest()!.state).toBe("failed");
    expect(await ks.getKey(`request:${REQ_ID}`)).toBeNull();
  });

  it("denied, done elsewhere, expired: nothing stored, request cleared", async () => {
    for (const [over, state] of [
      [{ status: "denied" }, "denied"],
      [{ status: "done" }, "closed"],
      [{ expiresAt: new Date(Date.now() - 1000).toISOString() }, "expired"],
    ] as const) {
      const { ks, store } = await fresh();
      localStorage.clear();
      await store.askForKeys(null);
      data.getKeyRequest.mockResolvedValue(row(over));
      await store.checkMyRequest();
      expect(store.myRequest()!.state).toBe(state);
      expect(await ks.getKey(`request:${REQ_ID}`)).toBeNull();
      expect(localStorage.getItem("key_request")).toBeNull();
    }
  });

  it("network error keeps the request and its key (no finish)", async () => {
    const { ks, store } = await fresh();
    await store.askForKeys(null);
    data.getKeyRequest.mockRejectedValue({ message: "Failed to fetch" });
    await expect(store.checkMyRequest()).rejects.toBeTruthy();
    expect(data.finishKeyRequest).not.toHaveBeenCalled();
    expect(await ks.getKey(`request:${REQ_ID}`)).not.toBeNull();
  });

  it("note fetch failing on an answer keeps the request for the next poll", async () => {
    const { ks, store } = await fresh();
    const k1 = await generateKey();
    points.latestPartnerNote.mockRejectedValue({ message: "Failed to fetch" });
    await expect(fullFlow(store, null, async () => ({ pairs: new Map([["rel1", k1]]), vault: null }))).rejects.toBeTruthy();
    expect(data.finishKeyRequest).not.toHaveBeenCalled();
    expect(await ks.getKey(`request:${REQ_ID}`)).not.toBeNull();
    expect(await ks.getKey("rel1")).toBeNull();
  });

  it("overlapping checks share one run: an answer ends done", async () => {
    const { store } = await fresh();
    const k1 = await generateKey();
    points.latestPartnerNote.mockImplementation(async (id: string) => (id === "rel1" ? encrypt(k1, "hi") : null));
    await store.askForKeys(null);
    const appr = await requestKeyPair();
    const responderPubkey = await publicKeyBytes(appr.publicKey);
    data.getKeyRequest.mockResolvedValue(row({ status: "begun", responderPubkey }));
    await store.checkMyRequest();
    const c = { requestId: REQ_ID, requester: ME, relId: null, devicePubkey: base64ToBytes(savedReq().pub), responderPubkey };
    const sealed = await sealApproval(c, appr.privateKey, { pairs: new Map([["rel1", k1]]), vault: null });
    data.getKeyRequest.mockResolvedValue(row({ status: "answered", responderPubkey, sealed }));
    await Promise.all([store.checkMyRequest(), store.checkMyRequest(), store.checkMyRequest()]);
    expect(store.myRequest()!.state).toBe("done");
  });

  it("own device: keys that open a partner note are stored; vault key kept when it opens the wrap", async () => {
    const { ks, store } = await fresh();
    const k1 = await generateKey();
    const vault = await generateKey();
    points.latestPartnerNote.mockImplementation(async (id: string) => (id === "rel1" ? encrypt(k1, "hello") : null));
    vaultData.getVault.mockResolvedValue({
      passkeys: [],
      pairKeys: new Map([
        ["rel2", new Uint8Array(60)],
        ["rel1", await sealKey(k1, vault, pairContext(ME, "rel1"))],
      ]),
    });
    await fullFlow(store, null, async () => ({
      pairs: new Map([["rel1", k1], ["rel2", await generateKey()], ["relX", await generateKey()]]),
      vault,
    }));
    expect(store.myRequest()!.state).toBe("done");
    expect(await exportKeyRaw((await ks.getKey("rel1"))!)).toEqual(await exportKeyRaw(k1));
    expect(await ks.getKey("rel2")).toBeNull(); // no partner note: not checkable, skipped
    expect(await ks.getKey("relX")).toBeNull();
    expect(await exportKeyRaw((await ks.getVaultKey(ME))!)).toEqual(await exportKeyRaw(vault));
    expect(vaultStore.keysArrived).toHaveBeenCalled();
    expect(data.finishKeyRequest).toHaveBeenCalledWith(REQ_ID);
  });

  it("checks against the partner's notes, so a planted key is rejected whole", async () => {
    const { ks, store } = await fresh();
    const real = await generateKey();
    points.latestPartnerNote.mockImplementation(async (id: string) => (id === "rel1" ? encrypt(real, "x") : null));
    await fullFlow(store, null, async () => ({ pairs: new Map([["rel1", await generateKey()]]), vault: await generateKey() }));
    expect(points.latestPartnerNote).toHaveBeenCalledWith("rel1", ME);
    expect(store.myRequest()!.state).toBe("failed");
    expect(await ks.getKey("rel1")).toBeNull();
    expect(await ks.getVaultKey(ME)).toBeNull();
  });

  it("vault key that doesn't open the vault's wrap is dropped", async () => {
    const { ks, store } = await fresh();
    const k1 = await generateKey();
    points.latestPartnerNote.mockResolvedValue(await encrypt(k1, "x"));
    vaultData.getVault.mockResolvedValue({
      passkeys: [],
      pairKeys: new Map([["rel1", await sealKey(k1, await generateKey(), pairContext(ME, "rel1"))]]),
    });
    await fullFlow(store, null, async () => ({ pairs: new Map([["rel1", k1]]), vault: await generateKey() }));
    expect(store.myRequest()!.state).toBe("done");
    expect(await ks.getKey("rel1")).not.toBeNull();
    expect(await ks.getVaultKey(ME)).toBeNull();
  });

  it("partner answer: only the asked pair's key (even without notes), never a vault key", async () => {
    const { ks, store } = await fresh();
    await fullFlow(
      store,
      "rel2",
      async () => ({ pairs: new Map([["rel1", await generateKey()], ["rel2", await generateKey()]]), vault: await generateKey() }),
      PARTNER,
    );
    expect(store.myRequest()!.state).toBe("done");
    expect(await ks.getKey("rel2")).not.toBeNull();
    expect(await ks.getKey("rel1")).toBeNull();
    expect(await ks.getVaultKey(ME)).toBeNull();
  });

  it("asking again cancels the previous request first", async () => {
    const { store } = await fresh();
    await store.askForKeys(null);
    data.createKeyRequest.mockResolvedValue("22222222-2222-3333-4444-555555555555");
    await store.askForKeys("rel1");
    expect(data.finishKeyRequest).toHaveBeenCalledWith(REQ_ID);
    expect(store.myRequest()!.relId).toBe("rel1");
  });
});

describe("stores/keyRequests helping side (PRD-61)", () => {
  it("lists only requests this device holds keys for, minus its own; stable objects", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    await store.askForKeys(null);
    const rows = [
      row(),
      row({ id: "a", requester: PARTNER, relationshipId: "rel1" }),
      row({ id: "b", requester: PARTNER, relationshipId: "rel2" }),
      row({ id: "c", requester: ME, relationshipId: null }),
    ];
    data.listLiveKeyRequests.mockResolvedValue(rows);
    await store.refreshHelpRequests();
    const first = store.helpRequests();
    expect(first.map((r) => r.id)).toEqual(["a", "c"]);
    expect(first[0]!.phase).toBe("new");
    data.listLiveKeyRequests.mockResolvedValue(rows.map((r) => ({ ...r })));
    await store.refreshHelpRequests();
    expect(store.helpRequests()[0]).toBe(first[0]);
  });

  it("a slow older refresh doesn't overwrite a newer one", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    let release!: (v: unknown) => void;
    data.listLiveKeyRequests.mockReturnValueOnce(new Promise((r) => (release = r)));
    const slow = store.refreshHelpRequests();
    data.listLiveKeyRequests.mockResolvedValueOnce([]);
    await store.refreshHelpRequests();
    release([row({ id: "a", requester: PARTNER, relationshipId: "rel1" })]);
    await slow;
    expect(store.helpRequests()).toEqual([]);
  });

  it("several live requests in one scope lock approval; other scopes don't count", async () => {
    const { store } = await fresh();
    const a = row({ id: "a", requester: PARTNER, relationshipId: "rel1" }) as never;
    const b = row({ id: "b", requester: PARTNER, relationshipId: "rel1" }) as never;
    const c = row({ id: "c", requester: PARTNER, relationshipId: null }) as never;
    expect(store.severalFrom(a, [a, c])).toBe(false);
    expect(store.severalFrom(a, [a, b, c])).toBe(true);
  });

  async function begunAndRevealed(store: Store, over: Record<string, unknown>) {
    const device = await requestKeyPair();
    const devicePubkey = await publicKeyBytes(device.publicKey);
    const nonce = newNonce();
    const base = row({ ...over, commitment: await commitment(devicePubkey, nonce) });
    data.listLiveKeyRequests.mockResolvedValue([base]);
    await store.refreshHelpRequests();
    await store.startCheck(store.helpRequests()[0]!);
    const pub = data.beginKeyRequest.mock.calls[0]![1] as Uint8Array;
    data.listLiveKeyRequests.mockResolvedValue([{ ...base, status: "revealed", responderPubkey: pub, devicePubkey, nonce }]);
    await store.refreshHelpRequests();
    const c = { requestId: REQ_ID, requester: base.requester as string, relId: base.relationshipId as string | null, devicePubkey, responderPubkey: pub };
    return { device, c, nonce, base };
  }

  it("show pictures, then code after reveal; partner approval seals only that pair's key", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    await ks.putKey("rel2", await generateKey());
    await ks.putVaultKey(ME, await generateKey());
    const { device, c, nonce } = await begunAndRevealed(store, { requester: PARTNER, relationshipId: "rel1" });
    const req = store.helpRequests()[0]!;
    expect(req.phase).toBe("mine");
    expect(req.code).toEqual(await requestCode({ ...c, nonce }));
    await store.approveRequest(req);
    const [id, sealed] = data.answerKeyRequest.mock.calls[0]!;
    expect(id).toBe(REQ_ID);
    const { openApproval } = await import("~/lib/crypto/approve");
    const got = await openApproval(c, device.privateKey, sealed as Uint8Array);
    expect([...got.pairs.keys()]).toEqual(["rel1"]);
    expect(got.vault).toBeNull();
  });

  it("own-device approval sends every held key and the vault key", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    await ks.putKey("rel2", await generateKey());
    await ks.putVaultKey(ME, await generateKey());
    const { device, c } = await begunAndRevealed(store, {});
    await store.approveRequest(store.helpRequests()[0]!);
    const { openApproval } = await import("~/lib/crypto/approve");
    const got = await openApproval(c, device.privateKey, data.answerKeyRequest.mock.calls[0]![1] as Uint8Array);
    expect([...got.pairs.keys()].sort()).toEqual(["rel1", "rel2"]);
    expect(got.vault).not.toBeNull();
  });

  it("a reveal that doesn't match its commitment is marked bad, no code", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    await begunAndRevealed(store, { requester: PARTNER, relationshipId: "rel1" });
    const r = store.helpRequests()[0]!;
    data.listLiveKeyRequests.mockResolvedValue([{ ...r, nonce: newNonce() }]);
    await store.refreshHelpRequests();
    expect(store.helpRequests()[0]).toMatchObject({ phase: "bad", code: null });
  });

  it("a commitment swapped after begin is bad, even with a matching reveal", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    const { base } = await begunAndRevealed(store, { requester: PARTNER, relationshipId: "rel1" });
    const pub = data.beginKeyRequest.mock.calls[0]![1] as Uint8Array;
    const other = await publicKeyBytes((await requestKeyPair()).publicKey);
    const n2 = newNonce();
    data.listLiveKeyRequests.mockResolvedValue([
      { ...base, status: "revealed", responderPubkey: pub, devicePubkey: other, nonce: n2, commitment: await commitment(other, n2) },
    ]);
    await store.refreshHelpRequests();
    expect(store.helpRequests()[0]).toMatchObject({ phase: "bad", code: null });
    await expect(store.approveRequest(store.helpRequests()[0]!)).rejects.toThrow();
    expect(data.answerKeyRequest).not.toHaveBeenCalled();
  });

  it("a scope relabelled after begin is bad: own-scope keys never go to a pair request", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    const { base } = await begunAndRevealed(store, { requester: PARTNER, relationshipId: "rel1" });
    const r = store.helpRequests()[0]!;
    data.listLiveKeyRequests.mockResolvedValue([{ ...base, ...r, requester: ME, relationshipId: null }]);
    await store.refreshHelpRequests();
    expect(store.helpRequests()[0]!.phase).toBe("bad");
  });

  it("my own pair request is not shown on my other device", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    data.listLiveKeyRequests.mockResolvedValue([row({ id: "p", requester: ME, relationshipId: "rel1" })]);
    await store.refreshHelpRequests();
    expect(store.helpRequests()).toEqual([]);
  });

  it("begun by another screen shows as elsewhere", async () => {
    const { ks, store } = await fresh();
    await ks.putKey("rel1", await generateKey());
    data.listLiveKeyRequests.mockResolvedValue([
      row({ requester: PARTNER, relationshipId: "rel1", status: "begun", responderPubkey: new Uint8Array(65) }),
    ]);
    await store.refreshHelpRequests();
    expect(store.helpRequests()[0]!.phase).toBe("elsewhere");
  });
});
