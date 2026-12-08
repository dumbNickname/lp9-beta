import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PasskeyError } from "~/lib/crypto/passkey";

const m = vi.hoisted(() => ({
  status: "none" as string,
  held: 1,
  missing: 0,
  setUp: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  unlock: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}));

vi.mock("~/lib/stores/vault", async () => {
  const { createSignal } = await import("solid-js");
  const [status, setStatus] = createSignal(m.status);
  return {
    vaultStatus: () => status(),
    heldKeys: () => m.held,
    missingKeys: () => m.missing,
    setUpPasskey: async () => {
      await m.setUp();
      setStatus("ready");
    },
    unlockWithPasskey: async () => {
      await m.unlock();
      setStatus("ready");
    },
    __set: setStatus,
  };
});

async function card(place: "home" | "settings" | "pair", status: string) {
  const store = (await import("~/lib/stores/vault")) as unknown as { __set: (s: string) => void };
  store.__set(status);
  const VaultCard = (await import("~/components/VaultCard")).default;
  return render(() => <VaultCard place={place} />);
}

beforeEach(() => {
  localStorage.clear();
  m.held = 1;
  m.missing = 0;
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("VaultCard (PRD-60)", () => {
  it("off: renders nothing", async () => {
    const { container } = await card("settings", "off");
    expect(container.textContent).toBe("");
  });

  it("none without pair keys: hidden on home, still offered in settings", async () => {
    m.held = 0;
    const { container, unmount } = await card("home", "none");
    expect(container.textContent).toBe("");
    unmount();
    await card("settings", "none");
    expect(screen.getByRole("button", { name: "Set up passkey" })).toBeTruthy();
  });

  it("settings: success line shows next to the ready state", async () => {
    await card("settings", "none");
    fireEvent.click(screen.getByRole("button", { name: "Set up passkey" }));
    await screen.findByText("Notes can now be unlocked on any device you sign in on.");
    expect(screen.getByRole("button", { name: "Add another passkey" })).toBeTruthy();
  });

  it("pair: unlock only when locked", async () => {
    const a = await card("pair", "none");
    expect(a.container.textContent).toBe("");
    a.unmount();
    await card("pair", "locked");
    expect(screen.getByRole("button", { name: "Use passkey" })).toBeTruthy();
  });

  it("set up on home, success line after", async () => {
    await card("home", "none");
    fireEvent.click(screen.getByRole("button", { name: "Set up passkey" }));
    await screen.findByText("Notes can now be unlocked on any device you sign in on.");
    expect(m.setUp).toHaveBeenCalledTimes(1);
  });

  it("home 'Not now' hides it on this device; settings still shows it", async () => {
    const first = await card("home", "none");
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Set up passkey" })).toBeNull());
    first.unmount();
    const again = await card("home", "none");
    expect(again.container.textContent).toBe("");
    again.unmount();
    await card("settings", "none");
    expect(screen.getByRole("button", { name: "Set up passkey" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Not now" })).toBeNull();
  });

  it("locked with missing keys: unlock copy; without: connect copy", async () => {
    m.missing = 2;
    const a = await card("home", "locked");
    expect(screen.getByRole("heading", { name: "Unlock notes" })).toBeTruthy();
    a.unmount();
    m.missing = 0;
    await card("home", "locked");
    expect(screen.getByRole("heading", { name: "Connect this device" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Use passkey" }));
    await screen.findByText("Notes unlocked on this device.");
  });

  it.each([
    ["cancelled", "No passkey used"],
    ["no_prf", "can't unlock notes with a passkey"],
    ["wrong", "doesn't open your notes"],
    ["vault_exists", "already has a passkey"],
  ] as const)("%s error: one calm line, retry stays", async (reason, text) => {
    m.missing = 1;
    m.unlock.mockRejectedValueOnce(new PasskeyError(reason));
    await card("settings", "locked");
    fireEvent.click(screen.getByRole("button", { name: "Use passkey" }));
    expect((await screen.findByRole("alert")).textContent).toContain(text);
    expect(screen.getByRole("button", { name: "Use passkey" })).toBeTruthy();
  });

  it("ready: settings offers another passkey, home shows nothing", async () => {
    const a = await card("home", "ready");
    expect(a.container.textContent).toBe("");
    a.unmount();
    await card("settings", "ready");
    expect(screen.getByRole("button", { name: "Add another passkey" })).toBeTruthy();
  });
});
