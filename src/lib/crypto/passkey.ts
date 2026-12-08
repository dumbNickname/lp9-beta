// WebAuthn passkeys used only as a local secret source via the PRF
// extension (PRD-60, D-60.3): nothing here authenticates to the server.

// wrong: the passkey answered but its output opens nothing (other passkey,
// tampered row). vault_exists: the account's vault was made on another
// device, so this one must unlock it instead of starting one.
export type PasskeyFailure =
  | "unsupported"
  | "cancelled"
  | "exists"
  | "no_prf"
  | "wrong"
  | "vault_exists"
  | "failed";

export class PasskeyError extends Error {
  constructor(readonly reason: PasskeyFailure) {
    super(reason);
  }
}

export function toBase64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function passkeysAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    typeof navigator.credentials?.create === "function"
  );
}

interface PrfResults {
  enabled?: boolean;
  results?: { first?: BufferSource };
}

const prfOf = (cred: PublicKeyCredential): PrfResults | undefined =>
  (cred.getClientExtensionResults() as { prf?: PrfResults }).prf;

const bytes = (b: BufferSource): Uint8Array =>
  b instanceof ArrayBuffer ? new Uint8Array(b) : new Uint8Array(b.buffer, b.byteOffset, b.byteLength);

function mapError(err: unknown): PasskeyError {
  if (err instanceof PasskeyError) return err;
  const name = (err as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "AbortError") return new PasskeyError("cancelled");
  if (name === "InvalidStateError") return new PasskeyError("exists");
  if (name === "NotSupportedError") return new PasskeyError("unsupported");
  return new PasskeyError("failed");
}

async function prfCapability(): Promise<boolean | undefined> {
  const pkc = window.PublicKeyCredential as unknown as {
    getClientCapabilities?: () => Promise<Record<string, boolean>>;
  };
  try {
    return (await pkc.getClientCapabilities?.())?.["extension:prf"];
  } catch {
    return undefined;
  }
}

export interface StoredPasskey {
  credentialId: string;
  salt: Uint8Array;
}

// Ask the user to use one of the given passkeys; returns which one and its
// PRF output for that passkey's salt.
export async function evaluatePrf(
  passkeys: StoredPasskey[],
): Promise<{ credentialId: string; prf: Uint8Array }> {
  if (!passkeysAvailable()) throw new PasskeyError("unsupported");
  // An empty list would open a "pick any passkey" prompt without PRF.
  if (!passkeys.length) throw new PasskeyError("failed");
  const evalByCredential: Record<string, { first: BufferSource }> = {};
  for (const p of passkeys) evalByCredential[p.credentialId] = { first: p.salt as BufferSource };
  try {
    const cred = (await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: passkeys.map((p) => ({
          type: "public-key" as const,
          id: fromBase64Url(p.credentialId) as BufferSource,
        })),
        userVerification: "required",
        extensions: { prf: { evalByCredential } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new PasskeyError("cancelled");
    const first = prfOf(cred)?.results?.first;
    if (!first) throw new PasskeyError("no_prf");
    return { credentialId: toBase64Url(bytes(cred.rawId)), prf: bytes(first) };
  } catch (err) {
    throw mapError(err);
  }
}

export interface NewPasskey {
  userHandle: Uint8Array;
  userName: string;
  rpName: string;
  salt: Uint8Array;
  exclude: string[];
}

// Create a passkey and get its PRF output for `salt`. Some platforms only
// report PRF support at creation; then one assertion fetches the output.
export async function createPasskey(opts: NewPasskey): Promise<{ credentialId: string; prf: Uint8Array }> {
  if (!passkeysAvailable()) throw new PasskeyError("unsupported");
  // Fail before a passkey is saved that could never unlock anything.
  if ((await prfCapability()) === false) throw new PasskeyError("no_prf");
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { id: location.hostname, name: opts.rpName },
        user: { id: opts.userHandle as BufferSource, name: opts.userName, displayName: opts.userName },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        excludeCredentials: opts.exclude.map((id) => ({
          type: "public-key" as const,
          id: fromBase64Url(id) as BufferSource,
        })),
        extensions: { prf: { eval: { first: opts.salt as BufferSource } } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
  } catch (err) {
    throw mapError(err);
  }
  if (!cred) throw new PasskeyError("cancelled");
  const credentialId = toBase64Url(bytes(cred.rawId));
  const prf = prfOf(cred);
  if (prf?.results?.first) return { credentialId, prf: bytes(prf.results.first) };
  if (!prf?.enabled) throw new PasskeyError("no_prf");
  return evaluatePrf([{ credentialId, salt: opts.salt }]);
}
