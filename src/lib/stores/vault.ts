import { createSignal } from "solid-js";
import { APP_NAME } from "~/constants";
import { generateKey, uuidBytes } from "~/lib/crypto/aes";
import { getKey, getVaultKey, putKey, putVaultKey } from "~/lib/crypto/keystore";
import { createPasskey, evaluatePrf, PasskeyError } from "~/lib/crypto/passkey";
import {
  openKey,
  pairContext,
  passkeyContext,
  PRF_SALT_BYTES,
  prfWrappingKey,
  sealKey,
} from "~/lib/crypto/vault";
import { addVaultPasskey, getVault, putVaultPairKey, touchVaultPasskey } from "~/lib/data/vault";
import { errorMessage } from "~/lib/data/errors";
import { isAnonymous, user } from "~/lib/session";

// off: anonymous, or the vault can't be read. none: no passkey yet.
// locked: a vault exists but this device lacks its key. ready: it has it.
export type VaultStatus = "off" | "none" | "locked" | "ready";

const OWNED = { ownedWrite: true } as const;
const [vaultStatus, setVaultStatus] = createSignal<VaultStatus>("off", OWNED);
// Pairs of this account whose key this device lacks.
const [missingKeys, setMissingKeys] = createSignal(0, OWNED);
// Pairs whose key this device holds (the set-up prompt needs one).
const [heldKeys, setHeldKeys] = createSignal(0, OWNED);
// Bumped when keys arrive from the vault, so notes re-decrypt.
const [keysTick, setKeysTick] = createSignal(0, OWNED);

let relIds: string[] = [];
let seq = 0;

// Platform name stored with a passkey (D-60.7), e.g. "Chrome on Windows".
export function platformLabel(ua = typeof navigator === "undefined" ? "" : navigator.userAgent): string {
  const os = /iPhone/.test(ua) ? "iPhone"
    : /iPad/.test(ua) ? "iPad"
    : /Android/.test(ua) ? "Android"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac"
    : /Windows/.test(ua) ? "Windows"
    : /Linux|CrOS/.test(ua) ? "Linux"
    : "";
  const browser = /Edg\//.test(ua) ? "Edge"
    : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome"
    : /Safari\//.test(ua) ? "Safari"
    : "";
  if (os === "iPhone" || os === "iPad") return os;
  if (os && browser) return `${browser} on ${os}`;
  return os || browser || "Passkey";
}

function signedInUser() {
  const u = user();
  return u && !isAnonymous() ? u : null;
}

function setOff(): void {
  setVaultStatus("off");
  setHeldKeys(0);
  setMissingKeys(0);
}

// Reconcile this device with the vault: when it holds the vault key, pull
// pair keys it lacks and push the ones the vault lacks (D-60.2, D-60.4).
// A newer run or a user switch stops older runs before their next write.
export async function syncVault(ids?: string[]): Promise<void> {
  if (ids) relIds = ids;
  const u = signedInUser();
  const my = ++seq;
  if (!u) return setOff();
  const live = () => my === seq && signedInUser()?.id === u.id;
  let snap;
  try {
    snap = await getVault(u.id);
  } catch {
    if (live()) setOff();
    return;
  }
  const vaultKey = await getVaultKey(u.id);
  const local = new Map(await Promise.all(relIds.map(async (id) => [id, await getKey(id)] as const)));
  if (snap.passkeys.length && vaultKey) {
    for (const id of relIds) {
      const wrapped = snap.pairKeys.get(id);
      const held = local.get(id);
      try {
        if (!held && wrapped) {
          const key = await openKey(wrapped, vaultKey, pairContext(u.id, id));
          if (!live()) return;
          await putKey(id, key);
          local.set(id, key);
          // Bump even if a newer run takes over: the key did arrive.
          setKeysTick((n) => n + 1);
        } else if (held && !wrapped) {
          const blob = await sealKey(held, vaultKey, pairContext(u.id, id));
          if (!live()) return;
          await putVaultPairKey(id, blob);
        }
      } catch {
        // One bad pair must not stop the others; the next sync retries.
      }
    }
  }
  if (!live()) return;
  setVaultStatus(!snap.passkeys.length ? "none" : vaultKey ? "ready" : "locked");
  setHeldKeys([...local.values()].filter(Boolean).length);
  setMissingKeys([...local.values()].filter((k) => !k).length);
}

// Passkey actions throw only PasskeyError and always end with a sync, so
// the cards follow the vault even after a failure.
async function guard(run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (err) {
    if (err instanceof PasskeyError) throw err;
    throw new PasskeyError("failed");
  } finally {
    await syncVault();
  }
}

// First passkey on the account, or another one on a device that holds the
// vault key (D-60.2). A vault that exists elsewhere is unlocked instead.
export async function setUpPasskey(): Promise<void> {
  const u = signedInUser();
  if (!u) throw new PasskeyError("failed");
  await guard(async () => {
    const snap = await getVault(u.id);
    let vaultKey = await getVaultKey(u.id);
    const first = !snap.passkeys.length;
    if (!first && !vaultKey) throw new PasskeyError("vault_exists");
    vaultKey ??= await generateKey();
    const salt = crypto.getRandomValues(new Uint8Array(PRF_SALT_BYTES));
    const { credentialId, prf } = await createPasskey({
      userHandle: uuidBytes(u.id),
      userName: u.email || `${APP_NAME} account`,
      rpName: APP_NAME,
      salt,
      exclude: snap.passkeys.map((p) => p.credentialId),
    });
    const wrapped = await sealKey(vaultKey, await prfWrappingKey(prf), passkeyContext(u.id, credentialId));
    try {
      await addVaultPasskey(credentialId, salt, wrapped, platformLabel(), first);
    } catch (err) {
      // Another device made the vault first: unlock with its passkey.
      if (errorMessage(err).includes("vault exists")) throw new PasskeyError("vault_exists");
      throw err;
    }
    await putVaultKey(u.id, vaultKey);
  });
}

// New device: one passkey tap brings the vault key, then every pair key.
export async function unlockWithPasskey(): Promise<void> {
  const u = signedInUser();
  if (!u) throw new PasskeyError("failed");
  await guard(async () => {
    const snap = await getVault(u.id);
    if (!snap.passkeys.length) throw new PasskeyError("failed");
    const { credentialId, prf } = await evaluatePrf(
      snap.passkeys.map((p) => ({ credentialId: p.credentialId, salt: p.salt })),
    );
    const row = snap.passkeys.find((p) => p.credentialId === credentialId);
    if (!row) throw new PasskeyError("wrong");
    let vaultKey: CryptoKey;
    try {
      vaultKey = await openKey(row.wrappedVaultKey, await prfWrappingKey(prf), passkeyContext(u.id, credentialId));
    } catch {
      throw new PasskeyError("wrong");
    }
    await putVaultKey(u.id, vaultKey);
    void touchVaultPasskey(credentialId).catch(() => undefined);
  });
}

// Keys stored by another path (approval): re-decrypt notes and recount.
export function keysArrived(): void {
  setKeysTick((n) => n + 1);
}

export { vaultStatus, missingKeys, heldKeys, keysTick };
