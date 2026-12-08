import { removeLocalWhere } from "~/lib/storage";

// Markers of the retired recovery password (PRD-62), dropped on app load.
const RETIRED_PREFIXES = ["recovery_prompted:"];

export function dropRetiredKeys(): void {
  removeLocalWhere((k) => RETIRED_PREFIXES.some((p) => k.startsWith(p)));
}
