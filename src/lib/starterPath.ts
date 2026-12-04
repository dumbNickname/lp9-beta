import { readLocal, writeLocal } from "~/lib/storage";
import type { Coupon, Point } from "~/lib/data/types";

// Day-1 "first steps" path, hidden per relationship once dismissed.
export const STARTER_HIDDEN_PREFIX = "starter_hidden:";

export type StarterStep = "give" | "mine" | "theirs";

export interface StarterState {
  give: boolean;
  mine: boolean;
  theirs: boolean;
  // The partner has made at least one wish I could say yes to.
  theirsReady: boolean;
}

// give: I sent a heart. mine: I made a wish. theirs: I said yes to one
// of my partner's wishes (approved, or approved and later retired).
export function starterState(feed: Point[], coupons: Coupon[], userId: string): StarterState {
  return {
    give: feed.some((f) => f.giver_id === userId),
    mine: coupons.some((c) => c.receiver_id === userId),
    theirs: coupons.some(
      (c) => c.receiver_id !== userId && (c.status === "approved" || c.status === "retired"),
    ),
    theirsReady: coupons.some((c) => c.receiver_id !== userId),
  };
}

export const starterDone = (s: StarterState) => s.give && s.mine && s.theirs;

export function starterHidden(relId: string): boolean {
  return readLocal(STARTER_HIDDEN_PREFIX + relId) !== null;
}

export function hideStarter(relId: string): void {
  writeLocal(STARTER_HIDDEN_PREFIX + relId, "1");
}
