import { createSignal, onCleanup } from "solid-js";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "~/lib/supabase";
import { clearKeys } from "~/lib/crypto/keystore";
import { KINDS_HINT_KEY } from "~/lib/kinds";
import { LAST_SEEN_PREFIX } from "~/lib/lastSeen";
import { LOOK_KEY } from "~/lib/look";
import { PENDING_INVITE_KEY } from "~/lib/pairing/pendingInvite";
import { PRIVACY_KEY } from "~/lib/privacy";
import { PRIVACY_HINT_KEY } from "~/lib/privacyHint";
import { PRIVATE_COUPONS_KEY } from "~/lib/privateCoupons";
import { RECOVERY_PROMPTED_PREFIX } from "~/lib/recoveryPrompted";
import { readLocal, removeLocal, removeLocalWhere, writeLocal } from "~/lib/storage";
import { STARTER_HIDDEN_PREFIX } from "~/lib/starterPath";
import { ACTIVE_REL_KEY } from "~/lib/stores/relationship";
import { VAULT_PROMPT_HIDDEN_KEY } from "~/lib/vaultPrompt";
import { KEY_REQUEST_KEY } from "~/lib/keyRequestKey";

const [session, setSession] = createSignal<Session | null>(null);
const [user, setUser] = createSignal<User | null>(null);
const [loading, setLoading] = createSignal(true);
// Set once initSession has applied the first session.
let ready = false;

// Last user id seen on this device (D-59.8). A different user's session
// means a sign-in or switch: the previous user's keys and local state go.
export const DEVICE_USER_KEY = "device_user";
// What a Google redirect was started for, read once on return.
export const AUTH_INTENT_KEY = "auth_intent";
export type AuthIntent = "link" | "signin";

export type AuthNotice = {
  kind: "linked" | "signed_in" | "new_account" | "taken" | "failed";
};
const [authNotice, setAuthNotice] = createSignal<AuthNotice | null>(null);

// True until the account has Google or a confirmed email (§3).
export const isAnonymous = (): boolean => user()?.is_anonymous !== false;

function apply(s: Session | null) {
  setSession(s);
  setUser(s?.user ?? null);
}

const RETURN_PARAMS = ["error", "error_code", "error_description"];

// Provider errors come back in the query (PKCE) or the fragment; the
// client keeps them there, so read and strip them once (one-shot input).
function readAuthReturn(): string | null {
  if (typeof window === "undefined" || !window.location) return null;
  const { search, hash } = window.location;
  for (const raw of [search, hash.startsWith("#") ? hash.slice(1) : ""]) {
    const p = new URLSearchParams(raw);
    if (RETURN_PARAMS.some((k) => p.has(k))) return p.get("error_code") ?? p.get("error") ?? "";
  }
  return null;
}

function cleanAuthReturn(): void {
  try {
    const url = new URL(window.location.href);
    RETURN_PARAMS.forEach((k) => url.searchParams.delete(k));
    const frag = new URLSearchParams(url.hash.slice(1));
    if (RETURN_PARAMS.some((k) => frag.has(k))) {
      RETURN_PARAMS.forEach((k) => frag.delete(k));
      url.hash = frag.toString();
    }
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch {
    // history unavailable
  }
}

async function wipeDeviceState(): Promise<void> {
  try {
    await clearKeys();
  } catch {
    // keystore unavailable; continue with the rest
  }
  const { keys, prefixes } = resetStorageKeys();
  removeLocalWhere((k) => keys.includes(k) || prefixes.some((p) => k.startsWith(p)));
}

async function adoptDeviceUser(id: string): Promise<void> {
  const previous = readLocal(DEVICE_USER_KEY);
  if (previous && previous !== id) await wipeDeviceState();
  writeLocal(DEVICE_USER_KEY, id);
}

// Google sign-in makes a new user when that address has no account yet
// (D-59.9): created and signed in within the same minute.
function isBrandNew(u: User): boolean {
  const created = Date.parse(u.created_at);
  const last = Date.parse(u.last_sign_in_at ?? "");
  return Number.isFinite(created) && Number.isFinite(last) && last - created < 60_000;
}

// Only a redirect this device started gets a notice; a crafted
// `?error_code=` link alone shows nothing.
function noticeFor(
  returned: string | null,
  intent: string | null,
  s: Session | null,
): AuthNotice | null {
  if (!intent) return null;
  if (returned !== null) {
    return { kind: returned === "identity_already_exists" ? "taken" : "failed" };
  }
  if (!s || s.user.is_anonymous !== false) return null;
  if (intent === "link") return { kind: "linked" };
  return { kind: isBrandNew(s.user) ? "new_account" : "signed_in" };
}

export async function initSession(): Promise<void> {
  const returned = readAuthReturn();
  const intent = readLocal(AUTH_INTENT_KEY);
  removeLocal(AUTH_INTENT_KEY);
  try {
    const {
      data: { session: existing },
    } = await supabase.auth.getSession();
    if (returned !== null) cleanAuthReturn();
    setAuthNotice(noticeFor(returned, intent, existing));

    if (existing) {
      await adoptDeviceUser(existing.user.id);
      apply(existing);
      return;
    }

    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) {
      console.error("Anonymous sign-in failed:", error.message);
      return;
    }
    if (data.session) await adoptDeviceUser(data.session.user.id);
    apply(data.session);
  } finally {
    ready = true;
    setLoading(false);
  }
}

export function subscribeToAuthChanges(): void {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, s) => {
    // initSession applies the first session itself (after the wipe check).
    if (!ready) return;
    // Another user appeared (email-code sign-in, or another tab switched):
    // never show them this user's local state; wipe and start clean.
    const previous = readLocal(DEVICE_USER_KEY);
    if (s && previous && s.user.id !== previous) {
      ready = false;
      void wipeDeviceState().then(() => {
        writeLocal(DEVICE_USER_KEY, s.user.id);
        window.location.reload();
      });
      return;
    }
    apply(s);
  });
  onCleanup(() => subscription.unsubscribe());
}

// Built lazily: stores/relationship imports this module (cycle).
export function resetStorageKeys(): { keys: string[]; prefixes: string[] } {
  return {
    keys: [
      PENDING_INVITE_KEY,
      KINDS_HINT_KEY,
      PRIVATE_COUPONS_KEY,
      ACTIVE_REL_KEY,
      PRIVACY_KEY,
      PRIVACY_HINT_KEY,
      LOOK_KEY,
      DEVICE_USER_KEY,
      AUTH_INTENT_KEY,
      VAULT_PROMPT_HIDDEN_KEY,
      KEY_REQUEST_KEY,
    ],
    prefixes: [RECOVERY_PROMPTED_PREFIX, LAST_SEEN_PREFIX, STARTER_HIDDEN_PREFIX],
  };
}

// "Reset account" (anonymous, D-26.2) and "Sign out on this device"
// (signed in, D-59.5): wipes this device's crypto keys and local markers,
// then signs out so the next load starts a fresh anonymous user. Server
// data stays (a signed-in user gets it back by signing in). Callers
// should reload after this resolves.
export async function resetAccount(): Promise<void> {
  await wipeDeviceState();
  try {
    // Local: "Sign out on this device" must not end other devices' sessions.
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // sign-out failed; reload still forces a fresh session attempt
  }
}

export { session, user, loading, authNotice, setAuthNotice };
