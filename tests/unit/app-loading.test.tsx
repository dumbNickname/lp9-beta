import { render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppLoading from "~/components/AppLoading";
import { HEAD_INIT_SCRIPT, RETURNING_INIT_SCRIPT, RETURNING_STORAGE_KEY } from "~/lib/theme";
import { ACTIVE_REL_KEY } from "~/lib/stores/relationship";

const root = document.documentElement;
const runScript = (src: string) => new Function(src)();

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete root.dataset.returning;
});

describe("AppLoading (PRD-58)", () => {
  it("has one status 'Loading' and no visible text", () => {
    const { container } = render(() => <AppLoading />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/^Loading$/);
    expect(status).toHaveClass("visually-hidden");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    const text = container.textContent!.replace(status.textContent!, "").trim();
    expect(text).toBe("");
  });

  it("renders both the mark and the skeleton, decorative parts hidden", () => {
    const { container } = render(() => <AppLoading />);
    const solo = container.querySelector(".app-loading-solo")!;
    const skeleton = container.querySelector(".app-loading-skeleton")!;
    expect(solo).toHaveAttribute("aria-hidden", "true");
    expect(skeleton).toHaveAttribute("aria-hidden", "true");
    expect(solo.querySelector("svg.mark")).not.toBeNull();
    expect(skeleton.querySelector(".app-loading-bar")).not.toBeNull();
    expect(skeleton.querySelector(".app-loading-wallet")).not.toBeNull();
    expect(skeleton.querySelectorAll(".app-loading-card").length).toBeGreaterThanOrEqual(2);
    expect(skeleton.querySelector("svg.mark")).not.toBeNull();
  });
});

describe("returning-device head script (PRD-58)", () => {
  it("uses the active-pair storage key", () => {
    expect(RETURNING_STORAGE_KEY).toBe(ACTIVE_REL_KEY);
    expect(HEAD_INIT_SCRIPT).toContain(RETURNING_INIT_SCRIPT);
  });

  it("sets the flag when an active pair is stored", () => {
    localStorage.setItem(ACTIVE_REL_KEY, "rel-1");
    runScript(HEAD_INIT_SCRIPT);
    expect(root.hasAttribute("data-returning")).toBe(true);
  });

  it("clears the flag when no active pair is stored", () => {
    root.dataset.returning = "";
    runScript(RETURNING_INIT_SCRIPT);
    expect(root.hasAttribute("data-returning")).toBe(false);
  });

  it("survives throwing storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(() => runScript(HEAD_INIT_SCRIPT)).not.toThrow();
    expect(root.hasAttribute("data-returning")).toBe(false);
    expect(root.dataset.theme).toBe("light");
  });
});
