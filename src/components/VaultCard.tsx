import { createSignal, Match, Show, Switch } from "solid-js";
import { KeyIcon } from "~/components/Icons";
import { PasskeyError, type PasskeyFailure } from "~/lib/crypto/passkey";
import {
  heldKeys,
  missingKeys,
  setUpPasskey,
  unlockWithPasskey,
  vaultStatus,
} from "~/lib/stores/vault";
import { hideVaultPrompt, vaultPromptHidden } from "~/lib/vaultPrompt";

const NO_PASSKEY =
  "This browser can't unlock notes with a passkey. Try another browser, or a device that already shows your notes.";

export const VAULT_ERRORS: Record<PasskeyFailure, string> = {
  cancelled: "No passkey used. Try again when you're ready.",
  exists: "This device already has a passkey for your account.",
  unsupported: NO_PASSKEY,
  no_prf: NO_PASSKEY,
  vault_exists: "Your account already has a passkey. Use it to unlock this device.",
  wrong: "That passkey doesn't open your notes. Try another one.",
  failed: "Something went wrong. Please try again.",
};

const DONE = {
  setup: "Notes can now be unlocked on any device you sign in on.",
  unlock: "Notes unlocked on this device.",
};

interface Props {
  // home: in the Give flow (set-up is dismissible); settings: always;
  // pair: next to locked notes, unlock only.
  place: "home" | "settings" | "pair";
}

// Passkey vault card (PRD-60): set up, unlock on a new device, or add
// another passkey. Renders nothing for anonymous users (D-60.6).
export default function VaultCard(props: Props) {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [done, setDone] = createSignal("");
  // eslint-disable-next-line solid/reactivity -- place is fixed per mount
  const [hidden, setHidden] = createSignal(props.place === "home" && vaultPromptHidden());

  const mode = (): "setup" | "unlock" | "ready" | null => {
    const s = vaultStatus();
    if (s === "locked") return "unlock";
    if (s === "none") {
      if (props.place === "settings") return "setup";
      if (props.place === "home" && heldKeys() > 0 && !hidden()) return "setup";
    }
    if (s === "ready" && props.place === "settings") return "ready";
    return null;
  };
  const label = (text: string) => (busy() ? "Working..." : text);

  const run = async (action: () => Promise<void>, message: string) => {
    if (busy()) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      await action();
      setDone(message);
    } catch (err) {
      setError(VAULT_ERRORS[err instanceof PasskeyError ? err.reason : "failed"]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Show when={mode() || done()}>
      <section class={["card vault-card", `vault-card--${props.place}`]} aria-live="polite">
        <Show when={done()}>
          <p class="vault-done">{done()}</p>
        </Show>
        <Show when={mode()}>
          <div class="vault-head">
            <span class="vault-art" aria-hidden="true">
              <KeyIcon />
            </span>
            <Switch>
              <Match when={mode() === "setup"}>
                <div>
                  <h2 class="vault-title">Unlock your notes on any device</h2>
                  <p class="vault-line">Save a passkey: Face ID, fingerprint or screen lock.</p>
                </div>
              </Match>
              <Match when={mode() === "unlock"}>
                <div>
                  <h2 class="vault-title">{missingKeys() > 0 ? "Unlock notes" : "Connect this device"}</h2>
                  <p class="vault-line">
                    {missingKeys() > 0
                      ? "Your notes are locked on this device. Your passkey opens them."
                      : "Use your passkey so pairs made here unlock on your other devices too."}
                  </p>
                </div>
              </Match>
              <Match when={mode() === "ready"}>
                <div>
                  <h2 class="vault-title">Passkey set up</h2>
                  <p class="vault-line">Notes unlock on any device you sign in on.</p>
                </div>
              </Match>
            </Switch>
          </div>
          <Show when={error()}>
            <p class="error" role="alert">{error()}</p>
          </Show>
          <div class="vault-actions">
            <Switch>
              <Match when={mode() === "setup"}>
                <button type="button" disabled={busy()} onClick={() => void run(setUpPasskey, DONE.setup)}>
                  {label("Set up passkey")}
                </button>
                <Show when={props.place === "home"}>
                  <button
                    type="button"
                    class="quiet small"
                    disabled={busy()}
                    onClick={() => {
                      hideVaultPrompt();
                      setHidden(true);
                    }}
                  >
                    Not now
                  </button>
                </Show>
              </Match>
              <Match when={mode() === "unlock"}>
                <button type="button" disabled={busy()} onClick={() => void run(unlockWithPasskey, DONE.unlock)}>
                  {label("Use passkey")}
                </button>
              </Match>
              <Match when={mode() === "ready"}>
                <button
                  type="button"
                  class="quiet small"
                  disabled={busy()}
                  onClick={() => void run(setUpPasskey, DONE.setup)}
                >
                  {label("Add another passkey")}
                </button>
              </Match>
            </Switch>
          </div>
        </Show>
      </section>
    </Show>
  );
}
