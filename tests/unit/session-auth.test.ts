import { beforeEach, describe, expect, it, vi } from "vitest";

const clearKeys = vi.fn(() => Promise.resolve());
type U = { id: string; is_anonymous?: boolean; created_at?: string; last_sign_in_at?: string };
let stored: { user: U } | null = null;
let listener: ((event: string, s: { user: U } | null) => void) | null = null;
const signInAnonymously = vi.fn(() =>
  Promise.resolve({ data: { session: { user: { id: "anon-new", is_anonymous: true } } }, error: null }),
);

vi.mock("~/lib/crypto/keystore", () => ({ clearKeys: () => clearKeys() }));
vi.mock("~/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: stored } }),
      signInAnonymously: () => signInAnonymously(),
      onAuthStateChange: (cb: typeof listener) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  },
}));

async function load() {
  vi.resetModules();
  return import("~/lib/session");
}

beforeEach(() => {
  localStorage.clear();
  clearKeys.mockClear();
  signInAnonymously.mockClear();
  stored = null;
  listener = null;
  window.history.replaceState(null, "", "/app");
});

describe("device user marker (D-59.8)", () => {
  it("keeps device state for the same user", async () => {
    localStorage.setItem("device_user", "u1");
    localStorage.setItem("active_relationship", "r1");
    stored = { user: { id: "u1" } };
    const { initSession } = await load();
    await initSession();
    expect(clearKeys).not.toHaveBeenCalled();
    expect(localStorage.getItem("active_relationship")).toBe("r1");
  });

  it("wipes keys and local state when another user's session appears", async () => {
    localStorage.setItem("device_user", "anon-old");
    localStorage.setItem("active_relationship", "r1");
    localStorage.setItem("theme", "dark");
    stored = { user: { id: "u2", is_anonymous: false } };
    const { initSession, user } = await load();
    await initSession();
    expect(clearKeys).toHaveBeenCalledOnce();
    expect(localStorage.getItem("active_relationship")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(localStorage.getItem("device_user")).toBe("u2");
    expect(user()?.id).toBe("u2");
  });

  it("first run records the user without wiping", async () => {
    localStorage.setItem("active_relationship", "r1");
    const { initSession } = await load();
    await initSession();
    expect(signInAnonymously).toHaveBeenCalledOnce();
    expect(clearKeys).not.toHaveBeenCalled();
    expect(localStorage.getItem("device_user")).toBe("anon-new");
  });
});

describe("Google return", () => {
  it("shows 'linked' once after a link redirect", async () => {
    localStorage.setItem("auth_intent", "link");
    stored = { user: { id: "u1", is_anonymous: false } };
    const { initSession, authNotice, isAnonymous } = await load();
    await initSession();
    expect(authNotice()).toEqual({ kind: "linked" });
    expect(isAnonymous()).toBe(false);
    expect(localStorage.getItem("auth_intent")).toBeNull();
  });

  it("no notice when the session is still anonymous", async () => {
    localStorage.setItem("auth_intent", "link");
    stored = { user: { id: "u1", is_anonymous: true } };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toBeNull();
  });

  it("maps identity_already_exists to 'taken' and strips the error params", async () => {
    localStorage.setItem("auth_intent", "link");
    window.history.replaceState(
      null,
      "",
      "/app?rel=r1&error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked",
    );
    stored = { user: { id: "u1", is_anonymous: true } };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toEqual({ kind: "taken" });
    expect(window.location.search).toBe("?rel=r1");
  });

  it("errors in the fragment are read and cleared too", async () => {
    localStorage.setItem("auth_intent", "signin");
    window.history.replaceState(null, "", "/app#error=access_denied&error_description=cancelled");
    stored = { user: { id: "u1", is_anonymous: true } };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toEqual({ kind: "failed" });
    expect(window.location.hash).toBe("");
  });

  it("leaves an invite fragment alone", async () => {
    window.history.replaceState(null, "", "/app#pair=abc");
    stored = { user: { id: "u1" } };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toBeNull();
    expect(window.location.hash).toBe("#pair=abc");
  });

  it("a crafted error link without a started redirect shows nothing", async () => {
    window.history.replaceState(null, "", "/app?error_code=identity_already_exists#k=1&error=x");
    stored = { user: { id: "u1", is_anonymous: true } };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toBeNull();
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#k=1");
  });

  it("Google sign-in that made a brand-new user says so (D-59.9)", async () => {
    localStorage.setItem("auth_intent", "signin");
    stored = {
      user: {
        id: "u9",
        is_anonymous: false,
        created_at: "2026-12-08T10:00:00Z",
        last_sign_in_at: "2026-12-08T10:00:02Z",
      },
    };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toEqual({ kind: "new_account" });
  });

  it("an older account is a plain welcome back", async () => {
    localStorage.setItem("auth_intent", "signin");
    stored = {
      user: {
        id: "u9",
        is_anonymous: false,
        created_at: "2026-11-01T10:00:00Z",
        last_sign_in_at: "2026-12-08T10:00:02Z",
      },
    };
    const { initSession, authNotice } = await load();
    await initSession();
    expect(authNotice()).toEqual({ kind: "signed_in" });
  });
});

describe("auth events after start", () => {
  async function started() {
    const mod = await load();
    const { createRoot } = await import("solid-js");
    createRoot(() => mod.subscribeToAuthChanges());
    await mod.initSession();
    return mod;
  }

  it("another user's session (email sign-in, other tab) wipes and reloads", async () => {
    const reload = vi.fn();
    const original = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...original, reload, href: original.href, search: "", hash: "" },
    });
    try {
      stored = { user: { id: "u1" } };
      localStorage.setItem("device_user", "u1");
      localStorage.setItem("active_relationship", "r1");
      const { user } = await started();
      listener!("SIGNED_IN", { user: { id: "u2", is_anonymous: false } });
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
      expect(clearKeys).toHaveBeenCalledOnce();
      expect(localStorage.getItem("active_relationship")).toBeNull();
      expect(localStorage.getItem("device_user")).toBe("u2");
      expect(user()?.id).toBe("u1");
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });

  it("the same user (token refresh, email linked) just updates", async () => {
    stored = { user: { id: "u1", is_anonymous: true } };
    localStorage.setItem("device_user", "u1");
    const { user, isAnonymous } = await started();
    listener!("USER_UPDATED", { user: { id: "u1", is_anonymous: false } });
    expect(clearKeys).not.toHaveBeenCalled();
    // Solid 2 reads lag writes until the next flush.
    await vi.waitFor(() => expect(isAnonymous()).toBe(false));
    expect(user()?.id).toBe("u1");
  });

  it("events before init finishes are ignored", async () => {
    const mod = await load();
    const { createRoot } = await import("solid-js");
    createRoot(() => mod.subscribeToAuthChanges());
    listener!("INITIAL_SESSION", { user: { id: "zz" } });
    expect(mod.user()).toBeNull();
  });
});
