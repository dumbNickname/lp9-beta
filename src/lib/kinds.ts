import type { Archetype, Relationship } from "~/lib/data/types";
import { readLocal, writeLocal } from "~/lib/storage";

// Relationship kinds (DESIGN §6c): a pair can be several at once. They
// pick which wish ideas show first and, later, prompt tone.
export const KINDS: { value: Archetype; label: string; hint: string }[] = [
  { value: "getting_to_know", label: "New together", hint: "Dating or just getting close" },
  { value: "established_couple", label: "Long-term", hint: "Years of shared life" },
  { value: "close_friends", label: "Close friends", hint: "Not romantic, still dear" },
];

const VALID = KINDS.map((k) => k.value) as string[];

export const kindLabel = (k: Archetype) => KINDS.find((x) => x.value === k)?.label ?? k;

// Deduped and valid, archetype (the first pick, which sets the look)
// first: the server stores the list itself sorted.
export function pairKinds(rel: Pick<Relationship, "archetype" | "kinds">): Archetype[] {
  const list = (rel.kinds ?? []).filter((k) => VALID.includes(k));
  return [...new Set([rel.archetype, ...list])];
}

// Last picks on this device, preselected on the next invite. Stored as a
// comma list under the old single-archetype key (old values still parse).
export const KINDS_HINT_KEY = "archetype_hint";

export function readKindsHint(): Archetype[] {
  const raw = readLocal(KINDS_HINT_KEY) ?? "";
  const list = raw.split(",").filter((k) => VALID.includes(k)) as Archetype[];
  return list.length ? [...new Set(list)] : ["getting_to_know"];
}

export function writeKindsHint(kinds: Archetype[]): void {
  if (kinds.length) writeLocal(KINDS_HINT_KEY, kinds.join(","));
}
