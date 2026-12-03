import { createEffect, createSignal, onSettled } from "solid-js";
import {
  applyEffectiveTheme,
  nextChoice,
  readStoredChoice,
  resolveEffectiveTheme,
  systemPrefersDark,
  writeStoredChoice,
  type ThemeChoice,
} from "~/lib/theme";

const LABELS: Record<ThemeChoice, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export default function ThemeToggle() {
  const [choice, setChoice] = createSignal<ThemeChoice>("system");
  let button: HTMLButtonElement | undefined;
  const label = (c: ThemeChoice) => `Theme: ${LABELS[c]}. Switch to ${LABELS[nextChoice(c)]}.`;
  // Written in an effect: hydration can leave reactive attributes stale.
  createEffect(choice, (c) => button?.setAttribute("aria-label", label(c)));

  const sync = (c: ThemeChoice) => {
    applyEffectiveTheme(resolveEffectiveTheme(c, systemPrefersDark()));
  };

  onSettled(() => {
    const stored = readStoredChoice();
    setChoice(stored);
    sync(stored);

    // In "system" mode, follow OS preference changes live.
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
    } catch {
      return;
    }
    const onChange = () => {
      if (choice() === "system") sync("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  });

  const cycle = () => {
    const next = nextChoice(choice());
    setChoice(next);
    writeStoredChoice(next);
    sync(next);
  };

  return (
    <button
      type="button"
      class="theme-toggle"
      ref={button}
      onClick={cycle}
      aria-label={label("system")}
    >
      <svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true">
        {choice() === "light" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
          </>
        ) : choice() === "dark" ? (
          <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
          </>
        )}
      </svg>
    </button>
  );
}
