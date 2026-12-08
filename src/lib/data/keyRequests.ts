import { supabase } from "~/lib/supabase";
import { byteaToBytes, bytesToBytea } from "./bytea";

export type KeyRequestStatus = "open" | "begun" | "revealed" | "answered" | "done" | "denied";
export const LIVE_STATUSES: readonly KeyRequestStatus[] = ["open", "begun", "revealed"];

export interface KeyRequest {
  id: string;
  requester: string;
  relationshipId: string | null;
  commitment: Uint8Array;
  deviceLabel: string;
  createdAt: string;
  expiresAt: string;
  status: KeyRequestStatus;
  responder: string | null;
  responderPubkey: Uint8Array | null;
  devicePubkey: Uint8Array | null;
  nonce: Uint8Array | null;
  sealed: Uint8Array | null;
}

const COLUMNS =
  "id, requester, relationship_id, commitment, device_label, created_at, expires_at, status, responder, responder_pubkey, device_pubkey, device_nonce, sealed_payload";

type Row = Record<string, unknown>;
const bytes = (v: unknown) => (v == null ? null : byteaToBytes(v));

function toRequest(r: Row): KeyRequest {
  return {
    id: r.id as string,
    requester: r.requester as string,
    relationshipId: (r.relationship_id as string | null) ?? null,
    commitment: byteaToBytes(r.commitment),
    deviceLabel: r.device_label as string,
    createdAt: r.created_at as string,
    expiresAt: r.expires_at as string,
    status: r.status as KeyRequestStatus,
    responder: (r.responder as string | null) ?? null,
    responderPubkey: bytes(r.responder_pubkey),
    devicePubkey: bytes(r.device_pubkey),
    nonce: bytes(r.device_nonce),
    sealed: bytes(r.sealed_payload),
  };
}

// Live requests this user may help with: their own (any scope) and the
// pairs they are in. RLS limits rows; the filter is still explicit.
export async function listLiveKeyRequests(userId: string, relIds: string[]): Promise<KeyRequest[]> {
  const scopes = [`requester.eq.${userId}`];
  if (relIds.length) scopes.push(`relationship_id.in.(${relIds.join(",")})`);
  const { data, error } = await supabase
    .from("key_requests")
    .select(COLUMNS)
    .in("status", [...LIVE_STATUSES])
    .gt("expires_at", new Date().toISOString())
    .or(scopes.join(","))
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => toRequest(r as Row));
}

export async function getKeyRequest(id: string): Promise<KeyRequest | null> {
  const { data, error } = await supabase.from("key_requests").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toRequest(data as Row) : null;
}

async function call(fn: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

export const createKeyRequest = async (relId: string | null, commitment: Uint8Array, label: string) =>
  (await call("create_key_request", { p_rel: relId, p_commitment: bytesToBytea(commitment), p_label: label })) as string;

export const beginKeyRequest = async (id: string, pubkey: Uint8Array) =>
  void (await call("begin_key_request", { p_id: id, p_pubkey: bytesToBytea(pubkey) }));

export const revealKeyRequest = async (id: string, pubkey: Uint8Array, nonce: Uint8Array) =>
  void (await call("reveal_key_request", { p_id: id, p_pubkey: bytesToBytea(pubkey), p_nonce: bytesToBytea(nonce) }));

export const answerKeyRequest = async (id: string, sealed: Uint8Array) =>
  void (await call("answer_key_request", { p_id: id, p_sealed: bytesToBytea(sealed) }));

export const denyKeyRequest = async (id: string) => void (await call("deny_key_request", { p_id: id }));

export const finishKeyRequest = async (id: string) => void (await call("finish_key_request", { p_id: id }));
