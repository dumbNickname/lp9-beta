import type { Claim } from "~/lib/data/types";
import { units } from "~/lib/look";

const DAY_MS = 86_400_000;

// Mirrors nudge_claim on the server, which enforces both.
export const NUDGE_MIN_AGE_MS = 7 * DAY_MS;
export const NUDGE_COOLDOWN_MS = DAY_MS;

export function claimStatusText(c: Claim, mine: boolean, partner: string): string {
  switch (c.status) {
    case "pending":
      return mine ? `Waiting for ${partner}` : "Waiting for you";
    case "accepted":
      return mine ? `${partner} said yes` : "You said yes";
    case "delivered":
      return "Done";
    case "declined":
      return mine ? `${partner} can't right now — ${units()} returned` : `You passed — ${units()} returned`;
    case "withdrawn":
      return `Withdrawn — ${units()} returned`;
    case "cancelled":
      return `Cancelled — ${units()} returned`;
    case "auto_refunded":
      return `No answer in 14 days — ${units()} returned`;
  }
}

export function canNudge(c: Claim, userId: string, now = Date.now()): boolean {
  if (c.claimer_id !== userId || c.status !== "pending") return false;
  const age = now - new Date(c.claimed_at).getTime();
  const sinceNudge = c.nudged_at ? now - new Date(c.nudged_at).getTime() : Infinity;
  return age >= NUDGE_MIN_AGE_MS && sinceNudge >= NUDGE_COOLDOWN_MS;
}
