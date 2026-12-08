import { supabase } from "~/lib/supabase";
import { PRF_SALT_BYTES, WRAP_BYTES } from "~/lib/crypto/vault";
import { byteaToBytes, bytesToBytea } from "./bytea";

// Same rule as the vault_add_passkey RPC.
const CREDENTIAL_ID = /^[A-Za-z0-9_-]{16,1400}$/;

export interface VaultPasskeyRow {
  credentialId: string;
  salt: Uint8Array;
  wrappedVaultKey: Uint8Array;
}

export interface VaultSnapshot {
  passkeys: VaultPasskeyRow[];
  pairKeys: Map<string, Uint8Array>;
}

// Own rows only (RLS); explicit user filter because PostgREST needs one.
export async function getVault(userId: string): Promise<VaultSnapshot> {
  const [pk, pairs] = await Promise.all([
    supabase
      .from("vault_passkeys")
      .select("credential_id, prf_salt, wrapped_vault_key")
      .eq("user_id", userId),
    supabase
      .from("vault_pair_keys")
      .select("relationship_id, wrapped_pair_key")
      .eq("user_id", userId),
  ]);
  if (pk.error) throw pk.error;
  if (pairs.error) throw pairs.error;
  return {
    // Drop malformed rows so one bad row can't break unlock for the rest.
    passkeys: (pk.data ?? [])
      .map((r) => ({
        credentialId: r.credential_id as string,
        salt: byteaToBytes(r.prf_salt),
        wrappedVaultKey: byteaToBytes(r.wrapped_vault_key),
      }))
      .filter(
        (r) =>
          CREDENTIAL_ID.test(r.credentialId) &&
          r.salt.length === PRF_SALT_BYTES &&
          r.wrappedVaultKey.length === WRAP_BYTES,
      ),
    pairKeys: new Map(
      (pairs.data ?? []).map((r) => [r.relationship_id as string, byteaToBytes(r.wrapped_pair_key)]),
    ),
  };
}

export async function addVaultPasskey(
  credentialId: string,
  salt: Uint8Array,
  wrappedVaultKey: Uint8Array,
  label: string,
  first: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("vault_add_passkey", {
    p_first: first,
    p_credential_id: credentialId,
    p_prf_salt: bytesToBytea(salt),
    p_wrapped_vault_key: bytesToBytea(wrappedVaultKey),
    p_label: label,
  });
  if (error) throw error;
}

export async function touchVaultPasskey(credentialId: string): Promise<void> {
  const { error } = await supabase.rpc("vault_touch_passkey", { p_credential_id: credentialId });
  if (error) throw error;
}

export async function putVaultPairKey(relId: string, wrapped: Uint8Array): Promise<void> {
  const { error } = await supabase.rpc("vault_put_pair_key", {
    p_rel_id: relId,
    p_wrapped_pair_key: bytesToBytea(wrapped),
  });
  if (error) throw error;
}
