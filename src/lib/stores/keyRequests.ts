import { createSignal } from "solid-js";
import { base64ToBytes, bytesToBase64, decrypt, sameKey } from "~/lib/crypto/aes";
import {
  commitment,
  commitmentMatches,
  newNonce,
  openApproval,
  publicKeyBytes,
  requestCode,
  requestKeyPair,
  sealApproval,
  type ApprovalKeys,
} from "~/lib/crypto/approve";
import { deleteKey, getKey, getVaultKey, putKey, putVaultKey } from "~/lib/crypto/keystore";
import { openKey, pairContext } from "~/lib/crypto/vault";
import { friendlyFrom, type FriendlyTable } from "~/lib/data/errors";
import {
  answerKeyRequest,
  beginKeyRequest,
  createKeyRequest,
  denyKeyRequest,
  finishKeyRequest,
  getKeyRequest,
  listLiveKeyRequests,
  revealKeyRequest,
  type KeyRequest,
} from "~/lib/data/keyRequests";
import { latestPartnerNote } from "~/lib/data/points";
import { getVault, type VaultSnapshot } from "~/lib/data/vault";
import { KEY_REQUEST_KEY } from "~/lib/keyRequestKey";
import { readJson, removeLocal, writeLocal } from "~/lib/storage";
import { user } from "~/lib/session";
import { relationships } from "~/lib/stores/relationship";
import { keysArrived, platformLabel, syncVault } from "~/lib/stores/vault";

// Unlock by approval (PRD-61, D-61.3). Asking side: one request per
// device; its private key sits in the keystore, its public key, nonce
// and the approver key it saw in localStorage. Helping side: live
// requests this device holds keys for.

const OWNED = { ownedWrite: true } as const;
const relIds = () => relationships().map((r) => r.id);
const expired = (r: KeyRequest) => Date.parse(r.expiresAt) <= Date.now();
const b64 = (b: Uint8Array) => bytesToBase64(b);
const same = (a: Uint8Array | null, b: Uint8Array | null) =>
  !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);

// Asking side ------------------------------------------------------------

export type AskState = "waiting" | "comparing" | "done" | "denied" | "expired" | "closed" | "failed";
export interface MyRequest {
  id: string;
  relId: string | null;
  state: AskState;
  code: number[] | null;
}
interface Saved {
  id: string;
  requester: string;
  relId: string | null;
  pub: string;
  nonce: string;
  responder: string | null;
}

const [myRequest, setMyRequest] = createSignal<MyRequest | null>(null, OWNED);
const requestSlot = (id: string) => `request:${id}`;
const saved = () => readJson<Saved>(KEY_REQUEST_KEY);
const save = (s: Saved) => writeLocal(KEY_REQUEST_KEY, JSON.stringify(s));

const ASK_ERRORS: FriendlyTable = [
  ["too many requests", "Too many requests. Wait a while, then try again."],
];
export const friendlyAskError = (err: unknown) =>
  friendlyFrom(err, ASK_ERRORS, "Couldn't send the request. Please try again.");

async function clearMine(id: string): Promise<void> {
  if (saved()?.id === id) removeLocal(KEY_REQUEST_KEY);
  await deleteKey(requestSlot(id)).catch(() => undefined);
}

// relId null: ask my other devices; otherwise ask that pair's partner.
export async function askForKeys(relId: string | null): Promise<void> {
  await cancelMyRequest();
  const requester = user()?.id;
  if (!requester) throw new Error("sign in first");
  const pair = await requestKeyPair();
  const pub = await publicKeyBytes(pair.publicKey);
  const nonce = newNonce();
  const id = await createKeyRequest(relId, await commitment(pub, nonce), platformLabel());
  await putKey(requestSlot(id), pair.privateKey);
  save({ id, requester, relId, pub: b64(pub), nonce: b64(nonce), responder: null });
  setMyRequest({ id, relId, state: "waiting", code: null });
}

export async function cancelMyRequest(): Promise<void> {
  const cur = myRequest();
  const id = cur?.id ?? saved()?.id;
  setMyRequest(null);
  if (!id) return;
  if (!cur || cur.state === "waiting" || cur.state === "comparing") {
    await finishKeyRequest(id).catch(() => undefined);
  }
  await clearMine(id);
}

async function settle(s: Saved, state: AskState): Promise<void> {
  await finishKeyRequest(s.id).catch(() => undefined);
  await clearMine(s.id);
  const cur = myRequest();
  setMyRequest({ id: s.id, relId: s.relId, code: cur?.id === s.id ? cur.code : null, state });
}

// Poll target for the asking device; also restores after a reload.
// Network errors throw and leave the request as it is.
let inflight: Promise<void> | null = null;
export function checkMyRequest(): Promise<void> {
  inflight ??= runCheck().finally(() => (inflight = null));
  return inflight;
}

async function runCheck(): Promise<void> {
  const s = saved();
  if (!s) return;
  if (myRequest()?.id !== s.id) setMyRequest({ id: s.id, relId: s.relId, state: "waiting", code: null });
  const req = await getKeyRequest(s.id);
  if (saved()?.id !== s.id) return;
  if (!req) return settle(s, "expired");
  if (req.status === "denied") return settle(s, "denied");
  if (req.status === "done") return settle(s, "closed");
  if (req.status !== "answered" && expired(req)) return settle(s, "expired");

  const pub = base64ToBytes(s.pub);
  const nonce = base64ToBytes(s.nonce);
  if (req.status === "open") {
    setMyRequest({ id: s.id, relId: s.relId, state: "waiting", code: null });
    return;
  }
  // The first approver key seen is the one the code covers; a later
  // different one means the row was changed.
  if (!req.responderPubkey) return settle(s, "failed");
  if (s.responder && !same(base64ToBytes(s.responder), req.responderPubkey)) return settle(s, "failed");
  if (!s.responder) save({ ...s, responder: b64(req.responderPubkey) });
  const c = { requestId: s.id, requester: s.requester, relId: s.relId, devicePubkey: pub, responderPubkey: req.responderPubkey };
  setMyRequest({ id: s.id, relId: s.relId, state: "comparing", code: await requestCode({ ...c, nonce }) });
  if (req.status === "begun") return revealKeyRequest(s.id, pub, nonce);
  if (req.status !== "answered" || !req.sealed) return;

  const me = s.requester;
  if (user()?.id !== me) return;
  const allowed = s.relId ? [s.relId] : relIds();
  const notes = new Map(await Promise.all(allowed.map(async (id) => [id, await latestPartnerNote(id, me)] as const)));
  const snap = s.relId ? null : await getVault(me).catch(() => null);

  let keys: ApprovalKeys;
  try {
    const priv = await getKey(requestSlot(s.id));
    if (!priv) throw new Error("request key gone");
    keys = await check(await openApproval(c, priv, req.sealed), s.relId, notes, snap, me);
  } catch {
    return settle(s, "failed");
  }
  for (const [id, key] of keys.pairs) if (!(await getKey(id))) await putKey(id, key);
  if (keys.vault) await putVaultKey(me, keys.vault);
  await settle(s, "done");
  keysArrived();
  void syncVault();
}

// Every check before any write. A pair key must open the newest note the
// partner wrote: someone holding this user's session can't write one, so
// they can't plant a key of their own. Own-device answers need such a
// note; a partner answer (server allows only the partner) may arrive for
// a pair with no notes yet. The vault key must open the vault's wrap of
// a checked key.
async function check(
  got: ApprovalKeys,
  relId: string | null,
  notes: Map<string, { ciphertext: Uint8Array; iv: Uint8Array } | null>,
  snap: VaultSnapshot | null,
  me: string,
): Promise<ApprovalKeys> {
  const pairs = new Map<string, CryptoKey>();
  for (const [id, key] of got.pairs) {
    if (!notes.has(id)) continue;
    const note = notes.get(id);
    if (note) await decrypt(key, note.ciphertext, note.iv);
    else if (!relId) continue;
    pairs.set(id, key);
  }
  if (!pairs.size) throw new Error("nothing usable");
  let vault: CryptoKey | null = null;
  if (got.vault && !relId && snap) {
    for (const [id, key] of pairs) {
      const wrapped = snap.pairKeys.get(id);
      if (!wrapped || !notes.get(id)) continue;
      const opened = await openKey(wrapped, got.vault, pairContext(me, id)).catch(() => null);
      if (opened && (await sameKey(opened, key))) {
        vault = got.vault;
        break;
      }
    }
  }
  return { pairs, vault };
}

// Helping side -----------------------------------------------------------

// new: nobody checks yet; mine: this screen checks; elsewhere: another
// screen started; bad: the revealed key doesn't match its commitment.
export type HelpPhase = "new" | "mine" | "elsewhere" | "bad";
export interface HelpRequest extends KeyRequest {
  phase: HelpPhase;
  code: number[] | null;
}

const [helpRequests, setHelpRequests] = createSignal<HelpRequest[]>([], OWNED);
// What this screen saw before posting its key: the reveal is checked
// against this commitment, and the scope sealed is this one, whatever
// the row says later.
interface Approving {
  priv: CryptoKey;
  pub: Uint8Array;
  commitment: Uint8Array;
  requester: string;
  relId: string | null;
  device?: Uint8Array;
}
const approving = new Map<string, Approving>();
let refreshSeq = 0;

async function toHelp(r: KeyRequest): Promise<HelpRequest> {
  const mine = approving.get(r.id);
  if (r.status === "open") return { ...r, phase: "new", code: null };
  if (!mine || !same(mine.pub, r.responderPubkey)) return { ...r, phase: "elsewhere", code: null };
  const pinned = { ...r, requester: mine.requester, relationshipId: mine.relId };
  if (
    !same(mine.commitment, r.commitment) ||
    r.requester !== mine.requester ||
    r.relationshipId !== mine.relId
  ) {
    return { ...pinned, phase: "bad", code: null };
  }
  if (r.status !== "revealed") return { ...pinned, phase: "mine", code: null };
  if (!r.devicePubkey || !r.nonce || !(await commitmentMatches(mine.commitment, r.devicePubkey, r.nonce))) {
    return { ...pinned, phase: "bad", code: null };
  }
  if (mine.device && !same(mine.device, r.devicePubkey)) return { ...pinned, phase: "bad", code: null };
  mine.device = r.devicePubkey;
  const code = await requestCode({
    requestId: r.id,
    requester: mine.requester,
    relId: mine.relId,
    devicePubkey: r.devicePubkey,
    responderPubkey: mine.pub,
    nonce: r.nonce,
  });
  return { ...pinned, phase: "mine", code };
}

const sig = (r: HelpRequest) => `${r.id}:${r.status}:${r.phase}:${r.code?.join() ?? ""}`;

// Live requests this device holds keys for, minus its own. Keeps the
// previous object while nothing changed so cards don't remount.
export async function refreshHelpRequests(): Promise<void> {
  const seq = ++refreshSeq;
  const me = user()?.id;
  if (!me) return void setHelpRequests([]);
  const ids = relIds();
  const rows = await listLiveKeyRequests(me, ids);
  const mineId = saved()?.id;
  const next: HelpRequest[] = [];
  for (const r of rows) {
    // My own pair request: only the partner can act on it.
    if (r.id === mineId || expired(r) || (r.relationshipId && r.requester === me)) continue;
    const holds = r.relationshipId ? await getKey(r.relationshipId) : r.requester === me && (await holdsAny(me, ids));
    if (holds) next.push(await toHelp(r));
  }
  if (seq !== refreshSeq || user()?.id !== me) return;
  const prev = new Map(helpRequests().map((r) => [sig(r), r]));
  setHelpRequests(next.map((r) => prev.get(sig(r)) ?? r));
  for (const id of approving.keys()) if (!rows.some((r) => r.id === id)) approving.delete(id);
}

async function holdsAny(me: string, ids: string[]): Promise<boolean> {
  if (await getVaultKey(me)) return true;
  for (const id of ids) if (await getKey(id)) return true;
  return false;
}

export const SEVERAL_TEXT = "Several devices are asking. Deny the ones you don't recognise.";

// D-61.2: more than one live request in the same scope locks approval.
export const severalFrom = (req: KeyRequest, all: KeyRequest[] = helpRequests()): boolean =>
  all.filter((r) => r.requester === req.requester && r.relationshipId === req.relationshipId).length > 1;

const HELP_ERRORS: FriendlyTable = [
  ["several requests", SEVERAL_TEXT],
  ["request closed", "This request has expired or was already answered."],
  ["no keys here", "This device can't unlock those notes."],
];
export const friendlyHelpError = (err: unknown) =>
  friendlyFrom(err, HELP_ERRORS, "Something went wrong. Please try again.");

const thenRefresh = async (fn: () => Promise<void>) => {
  try {
    await fn();
  } finally {
    await refreshHelpRequests().catch(() => undefined);
  }
};

// "Show pictures": post this screen's key; the asking device reveals.
export function startCheck(req: HelpRequest): Promise<void> {
  return thenRefresh(async () => {
    const pair = await requestKeyPair();
    const pub = await publicKeyBytes(pair.publicKey);
    approving.set(req.id, {
      priv: pair.privateKey,
      pub,
      commitment: req.commitment,
      requester: req.requester,
      relId: req.relationshipId,
    });
    await beginKeyRequest(req.id, pub);
  });
}

// "They match": seal keys to the revealed device key.
export function approveRequest(req: HelpRequest): Promise<void> {
  return thenRefresh(async () => {
    const me = user()?.id;
    const mine = approving.get(req.id);
    if (!me || !mine?.device || req.phase !== "mine" || !req.code) throw new Error("request closed");
    if (!mine.relId && mine.requester !== me) throw new Error("request closed");
    const keys: ApprovalKeys = { pairs: new Map(), vault: null };
    for (const id of mine.relId ? [mine.relId] : relIds()) {
      const key = await getKey(id);
      if (key) keys.pairs.set(id, key);
    }
    if (!mine.relId) keys.vault = await getVaultKey(me);
    if (!keys.pairs.size && !keys.vault) throw new Error("no keys here");
    const sealed = await sealApproval(
      {
        requestId: req.id,
        requester: mine.requester,
        relId: mine.relId,
        devicePubkey: mine.device,
        responderPubkey: mine.pub,
      },
      mine.priv,
      keys,
    );
    await answerKeyRequest(req.id, sealed);
    approving.delete(req.id);
  });
}

export function denyRequest(req: HelpRequest): Promise<void> {
  return thenRefresh(async () => {
    await denyKeyRequest(req.id);
    approving.delete(req.id);
  });
}

export { myRequest, helpRequests };
