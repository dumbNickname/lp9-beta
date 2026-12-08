import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const clearKeys = vi.fn(() => Promise.resolve());
const signOut = vi.fn<(opts?: unknown) => Promise<{ error: null }>>(() =>
  Promise.resolve({ error: null }),
);

vi.mock("~/lib/crypto/keystore", () => ({
  clearKeys: () => clearKeys(),
}));

vi.mock("~/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: null } })),
      signInAnonymously: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: (opts?: unknown) => signOut(opts),
    },
  },
}));

beforeEach(() => {
  localStorage.clear();
  clearKeys.mockClear();
  signOut.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("resetAccount", () => {
  it("clears keys, pairing localStorage markers, and signs out", async () => {
    localStorage.setItem("pair_invite_pending", "x");
    localStorage.setItem("archetype_hint", "close_friends");
    localStorage.setItem("theme", "dark"); // unrelated — must survive

    const { resetAccount } = await import("~/lib/session");
    await resetAccount();

    expect(clearKeys).toHaveBeenCalledOnce();
    expect(signOut).toHaveBeenCalledOnce();
    // This device only (D-59.5): other devices stay signed in.
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(localStorage.getItem("pair_invite_pending")).toBeNull();
    expect(localStorage.getItem("archetype_hint")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("dropRetiredKeys removes old recovery_prompted markers only (PRD-62)", async () => {
    localStorage.setItem("recovery_prompted:r1", "1");
    localStorage.setItem("recovery_prompted:r2", "1");
    localStorage.setItem("theme", "dark");
    const { dropRetiredKeys } = await import("~/lib/retiredKeys");
    dropRetiredKeys();
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("clears every registered device key and prefix, and nothing else", async () => {
    const { resetAccount, resetStorageKeys } = await import("~/lib/session");
    const { keys, prefixes } = resetStorageKeys();
    expect(keys).toEqual(
      expect.arrayContaining([
        "pair_invite_pending",
        "archetype_hint",
        "private_coupons",
        "active_relationship",
        "privacy_mode",
        "privacy_hint_seen",
      ]),
    );
    expect(prefixes).toEqual(expect.arrayContaining(["last_seen:", "starter_hidden:"]));
    expect(prefixes).not.toContain("recovery_prompted:"); // retired (PRD-62)
    for (const k of keys) localStorage.setItem(k, "x");
    for (const p of prefixes) localStorage.setItem(`${p}r1`, "x");
    localStorage.setItem("theme", "dark");

    await resetAccount();

    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("theme")).toBe("dark");
  });
});
