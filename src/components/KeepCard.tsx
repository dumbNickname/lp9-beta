import { createSignal, Show } from "solid-js";
import { KeyIcon } from "~/components/Icons";
import { isAnonymous } from "~/lib/session";
import { hideKeepPrompt, keepPromptHidden } from "~/lib/vaultPrompt";

// Anonymous users: signing in keeps pairs, and with a passkey the notes,
// on any device (PRD-62). Dismissed per device; Settings keeps the entry.
export default function KeepCard(props: { onSignIn: () => void }) {
  const [hidden, setHidden] = createSignal(keepPromptHidden());
  return (
    <Show when={isAnonymous() && !hidden()}>
      <section class="card vault-card vault-card--home">
        <div class="vault-head">
          <span class="vault-art" aria-hidden="true">
            <KeyIcon />
          </span>
          <div>
            <h2 class="vault-title">Keep this on any device</h2>
            <p class="vault-line">Sign in, so a new phone brings back your pair and your notes.</p>
          </div>
        </div>
        <div class="vault-actions">
          <button type="button" onClick={() => props.onSignIn()}>
            Sign in
          </button>
          <button
            type="button"
            class="quiet small"
            onClick={() => {
              hideKeepPrompt();
              setHidden(true);
            }}
          >
            Not now
          </button>
        </div>
      </section>
    </Show>
  );
}
