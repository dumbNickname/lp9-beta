import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";

const initSession = vi.fn(() => Promise.resolve());
vi.mock("~/lib/session", () => ({
  initSession: () => initSession(),
  subscribeToAuthChanges: () => {},
}));

const { default: SessionProvider } = await import("~/components/SessionProvider");

describe("SessionProvider", () => {
  it("signs in only once the app is shown, never on public pages", () => {
    const [active, setActive] = createSignal(false);
    render(() => <SessionProvider active={active}>page</SessionProvider>);
    flush();
    expect(initSession).not.toHaveBeenCalled();

    setActive(true);
    flush();
    expect(initSession).toHaveBeenCalledTimes(1);

    setActive(false);
    flush();
    setActive(true);
    flush();
    expect(initSession).toHaveBeenCalledTimes(1);
  });
});
