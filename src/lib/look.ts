import { createSignal } from "solid-js";
import type { Archetype } from "~/lib/data/types";
import { writeLocal } from "~/lib/storage";

// The pair's look (DESIGN §6c): the first kind decides. Friends give
// stars on a teal lean; couples give hearts. Set by the dashboard from
// the selected pair, so a change in Settings adapts the whole app.
export type Look = "couple" | "friends";

const [look, setLookSignal] = createSignal<Look>("couple");
export { look };

// Last look on this device, read by the head script so the /app loader
// paints in the pair's colours before the pair loads (PRD-58).
export const LOOK_KEY = "pair_look";

export const lookFor = (kinds: Archetype[]): Look =>
  kinds[0] === "close_friends" ? "friends" : "couple";

export function setLook(next: Look): void {
  setLookSignal(next);
  if (typeof document !== "undefined") {
    if (next === "friends") document.documentElement.dataset.look = "friends";
    else delete document.documentElement.dataset.look;
  }
  writeLocal(LOOK_KEY, next);
}

// "heart"/"hearts" or "star"/"stars" for the current look.
export function unit(n = 2): string {
  const word = look() === "friends" ? "star" : "heart";
  return n === 1 ? word : `${word}s`;
}

export const units = () => unit(2);
