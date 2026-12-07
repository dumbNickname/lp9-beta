import { readLocal, writeLocal } from "~/lib/storage";

export type ThemeChoice = "light" | "dark" | "system";
export type EffectiveTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
const CHOICES: ThemeChoice[] = ["light", "dark", "system"];

// Coerce any stored value (possibly garbage) into a valid choice.
export function normalizeChoice(value: unknown): ThemeChoice {
  return CHOICES.includes(value as ThemeChoice)
    ? (value as ThemeChoice)
    : "system";
}

// Given the user's choice and the OS preference, resolve what to paint.
export function resolveEffectiveTheme(
  choice: ThemeChoice,
  systemPrefersDark: boolean,
): EffectiveTheme {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
}

// Cycle order for the toggle: light -> dark -> system -> light ...
export function nextChoice(choice: ThemeChoice): ThemeChoice {
  const i = CHOICES.indexOf(choice);
  return CHOICES[(i + 1) % CHOICES.length]!;
}

// --- Browser-side helpers (guard for SSR / private mode where storage
// may be unavailable) ---

export function readStoredChoice(): ThemeChoice {
  return normalizeChoice(readLocal(THEME_STORAGE_KEY));
}

export function writeStoredChoice(choice: ThemeChoice): void {
  writeLocal(THEME_STORAGE_KEY, choice);
}

export function systemPrefersDark(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

// Browser chrome colour per theme (PRD-52): matches --color-bg.
export const THEME_COLORS: Record<EffectiveTheme, string> = {
  light: "#fdf6f7",
  dark: "#1c0a0f",
};

function setThemeColorMeta(theme: EffectiveTheme): void {
  try {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = THEME_COLORS[theme];
  } catch {
    // no DOM
  }
}

export function applyEffectiveTheme(theme: EffectiveTheme): void {
  document.documentElement.dataset.theme = theme;
  setThemeColorMeta(theme);
}

// Inline script injected into <head> before paint to set the correct
// data-theme with no flash. Kept dependency-free and defensive: any
// failure falls back to light. Mirrors the pure functions above.
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var c = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    if (c !== "light" && c !== "dark" && c !== "system") c = "system";
    var dark = c === "dark" ||
      (c === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    var m = document.createElement("meta");
    m.name = "theme-color";
    m.content = dark ? ${JSON.stringify(THEME_COLORS.dark)} : ${JSON.stringify(THEME_COLORS.light)};
    document.head.appendChild(m);
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
`.trim();

// Same key as ACTIVE_REL_KEY in the relationship store (a test keeps them
// equal); not imported so the head script stays free of store modules.
export const RETURNING_STORAGE_KEY = "active_relationship";
// Same as LOOK_KEY in the look module (a test keeps them equal).
export const LOOK_STORAGE_KEY = "pair_look";

// Inline head script (PRD-58): flag a device that has an active pair so
// the /app loader shows the dashboard skeleton, not the lone mark, from
// the first paint. CSS reads html[data-returning]. A paired device also
// gets its last look (friends = teal) so the loader never flashes rose.
// Never throws.
export const RETURNING_INIT_SCRIPT = `
(function () {
  try {
    var r = document.documentElement;
    if (localStorage.getItem(${JSON.stringify(RETURNING_STORAGE_KEY)})) {
      r.dataset.returning = "";
      if (localStorage.getItem(${JSON.stringify(LOOK_STORAGE_KEY)}) === "friends") r.dataset.look = "friends";
    } else delete r.dataset.returning;
  } catch (e) {}
})();
`.trim();

export const HEAD_INIT_SCRIPT = `${THEME_INIT_SCRIPT}\n${RETURNING_INIT_SCRIPT}`;
