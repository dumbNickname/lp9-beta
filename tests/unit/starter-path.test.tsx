import { fireEvent, render } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StarterPath from "~/components/StarterPath";
import type { Coupon, Point } from "~/lib/data/types";
import { hideStarter, starterDone, starterHidden, starterState } from "~/lib/starterPath";

const pt = (giver: string) => ({ giver_id: giver, event_date: "2026-12-01", amount: 1 }) as unknown as Point;
const wish = (receiver: string, status: Coupon["status"]) =>
  ({ receiver_id: receiver, giver_id: receiver === "me" ? "p" : "me", status }) as unknown as Coupon;

describe("starterState", () => {
  it("starts with nothing done", () => {
    expect(starterState([], [], "me")).toEqual({ give: false, mine: false, theirs: false, theirsReady: false });
  });

  it("counts only my own heart and my own wish", () => {
    const s = starterState([pt("p")], [wish("p", "draft")], "me");
    expect(s).toEqual({ give: false, mine: false, theirs: false, theirsReady: true });
    expect(starterState([pt("me")], [wish("me", "draft")], "me")).toMatchObject({ give: true, mine: true });
  });

  it("theirs is done once I said yes to a partner wish", () => {
    expect(starterState([], [wish("p", "declined")], "me").theirs).toBe(false);
    expect(starterState([], [wish("p", "approved")], "me").theirs).toBe(true);
    expect(starterState([], [wish("p", "retired")], "me").theirs).toBe(true);
  });

  it("is done when all three are", () => {
    expect(starterDone({ give: true, mine: true, theirs: false, theirsReady: true })).toBe(false);
    expect(starterDone({ give: true, mine: true, theirs: true, theirsReady: true })).toBe(true);
  });
});

describe("starter hidden flag", () => {
  beforeEach(() => localStorage.clear());
  it("is per relationship", () => {
    hideStarter("r1");
    expect(starterHidden("r1")).toBe(true);
    expect(starterHidden("r2")).toBe(false);
  });
});

describe("StarterPath", () => {
  it("marks done stops, the next step, and routes taps", () => {
    const onGo = vi.fn();
    const onHide = vi.fn();
    const { getByRole } = render(() => (
      <StarterPath state={{ give: true, mine: false, theirs: false, theirsReady: false }} partnerName="Bo" onGo={onGo} onHide={onHide} />
    ));
    expect(getByRole("button", { name: "Send a heart, done" })).toBeInTheDocument();
    const wishBtn = getByRole("button", { name: "Make a wish" });
    expect(wishBtn.getAttribute("aria-current")).toBe("step");
    fireEvent.click(wishBtn);
    expect(onGo).toHaveBeenCalledWith("mine");
    fireEvent.click(getByRole("button", { name: "Say yes to Bo's wish, once Bo makes one" }));
    expect(onGo).toHaveBeenCalledWith("theirs");
    fireEvent.click(getByRole("button", { name: "Hide first steps" }));
    expect(onHide).toHaveBeenCalled();
  });
});
