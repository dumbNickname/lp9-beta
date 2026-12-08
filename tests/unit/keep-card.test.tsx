import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import KeepCard from "~/components/KeepCard";

const m = vi.hoisted(() => ({ anon: true }));
vi.mock("~/lib/session", () => ({ isAnonymous: () => m.anon }));

beforeEach(() => {
  localStorage.clear();
  m.anon = true;
});
afterEach(cleanup);

async function keep(onSignIn = vi.fn()) {
  return { onSignIn, ...render(() => <KeepCard onSignIn={onSignIn} />) };
}

describe("KeepCard (PRD-62)", () => {
  it("anonymous: offers sign in; Sign in opens settings", async () => {
    const { onSignIn } = await keep();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onSignIn).toHaveBeenCalled();
  });

  it("Not now hides it for good on this device", async () => {
    const a = await keep();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(a.container.textContent).toBe("");
    expect(localStorage.getItem("keep_prompt_hidden")).toBe("1");
    a.unmount();
    const b = await keep();
    expect(b.container.textContent).toBe("");
  });

  it("signed in: nothing", async () => {
    m.anon = false;
    const { container } = await keep();
    expect(container.textContent).toBe("");
  });
});
