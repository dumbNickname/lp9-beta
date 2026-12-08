import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPasskey,
  evaluatePrf,
  fromBase64Url,
  PasskeyError,
  passkeysAvailable,
  toBase64Url,
} from "~/lib/crypto/passkey";

const RAW_ID = new Uint8Array([1, 2, 3, 250, 251, 252, 253, 254, 255, 9, 8, 7, 6, 5, 4, 3]);
const ID = toBase64Url(RAW_ID);
const OUT = new Uint8Array(32).fill(5).buffer;

function cred(prf: unknown, rawId = RAW_ID) {
  return { rawId: rawId.buffer, getClientExtensionResults: () => ({ prf }) };
}

const named = (name: string) => Object.assign(new Error(name), { name });

let create: ReturnType<typeof vi.fn>;
let get: ReturnType<typeof vi.fn>;

beforeEach(() => {
  create = vi.fn();
  get = vi.fn();
  vi.stubGlobal("PublicKeyCredential", function PublicKeyCredential() {});
  Object.defineProperty(navigator, "credentials", { value: { create, get }, configurable: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const opts = {
  userHandle: new Uint8Array(16),
  userName: "a@example.com",
  rpName: "Endeary",
  salt: new Uint8Array(32).fill(1),
  exclude: [ID],
};

describe("crypto/passkey (PRD-60)", () => {
  it("base64url round trip without padding or +/", () => {
    expect(ID).not.toMatch(/[+/=]/);
    expect(fromBase64Url(ID)).toEqual(RAW_ID);
  });

  it("feature detection follows PublicKeyCredential", () => {
    expect(passkeysAvailable()).toBe(true);
    vi.stubGlobal("PublicKeyCredential", undefined);
    expect(passkeysAvailable()).toBe(false);
  });

  it("create returns the PRF output when the platform gives it at creation", async () => {
    create.mockResolvedValue(cred({ enabled: true, results: { first: OUT } }));
    const r = await createPasskey(opts);
    expect(r.credentialId).toBe(ID);
    expect(r.prf).toEqual(new Uint8Array(OUT));
    expect(get).not.toHaveBeenCalled();
    const pk = create.mock.calls[0]![0].publicKey;
    expect(pk.rp.id).toBe(location.hostname);
    expect(pk.extensions.prf.eval.first).toBe(opts.salt);
    expect(pk.excludeCredentials[0].id).toEqual(RAW_ID);
    expect(pk.authenticatorSelection.userVerification).toBe("required");
  });

  it("create with PRF enabled but no output runs one assertion for it", async () => {
    create.mockResolvedValue(cred({ enabled: true }));
    get.mockResolvedValue(cred({ results: { first: OUT } }));
    const r = await createPasskey(opts);
    expect(r.prf).toEqual(new Uint8Array(OUT));
    const pk = get.mock.calls[0]![0].publicKey;
    expect(pk.extensions.prf.evalByCredential[ID].first).toBe(opts.salt);
  });

  it("create without PRF fails with no_prf", async () => {
    create.mockResolvedValue(cred(undefined));
    await expect(createPasskey(opts)).rejects.toMatchObject({ reason: "no_prf" });
  });

  it("maps cancel and duplicate errors", async () => {
    create.mockRejectedValue(named("NotAllowedError"));
    await expect(createPasskey(opts)).rejects.toMatchObject({ reason: "cancelled" });
    create.mockRejectedValue(named("InvalidStateError"));
    await expect(createPasskey(opts)).rejects.toMatchObject({ reason: "exists" });
    create.mockRejectedValue(named("SecurityError"));
    await expect(createPasskey(opts)).rejects.toMatchObject({ reason: "failed" });
  });

  it("assertion without PRF output fails with no_prf", async () => {
    get.mockResolvedValue(cred({}));
    await expect(evaluatePrf([{ credentialId: ID, salt: opts.salt }])).rejects.toBeInstanceOf(PasskeyError);
    await expect(evaluatePrf([{ credentialId: ID, salt: opts.salt }])).rejects.toMatchObject({ reason: "no_prf" });
  });

  it("unsupported browser fails before asking", async () => {
    vi.stubGlobal("PublicKeyCredential", undefined);
    await expect(evaluatePrf([])).rejects.toMatchObject({ reason: "unsupported" });
    expect(get).not.toHaveBeenCalled();
  });
});
