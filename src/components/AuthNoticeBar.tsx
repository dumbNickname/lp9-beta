import { createSignal, Show } from "solid-js";
import Callout from "~/components/Callout";
import { MESSAGES, signInWithGoogle } from "~/components/SignInPanel";
import type { AuthFailure } from "~/lib/account";
import { authNotice, setAuthNotice } from "~/lib/session";

const TEXT = {
  linked: "Account saved. Sign in with Google on any device to get your pairs.",
  signed_in: "Signed in. Welcome back.",
  new_account:
    "No account used that Google address yet, so we made a new one. Signed in.",
  taken: "That Google account already has its own account here.",
  failed: "Sign-in didn't finish. Nothing changed; you can try again in Settings.",
} as const;

// One-shot result of a Google redirect (PRD-59), shown in the page flow
// above the app, never over it.
export default function AuthNoticeBar() {
  const [failure, setFailure] = createSignal<AuthFailure | null>(null);
  const dismiss = () => {
    setAuthNotice(null);
    setFailure(null);
  };
  const useExisting = async () => {
    const failed = await signInWithGoogle();
    if (failed) setFailure(failed);
  };
  return (
    <Show when={authNotice()}>
      {(n) => (
        <div class="auth-notice">
          <Callout variant={n().kind === "taken" || n().kind === "failed" ? "warning" : "info"}>
            <p>{TEXT[n().kind]}</p>
            <Show when={failure()}>
              {(f) => (
                <p class="error" role="alert">
                  {MESSAGES[f()]}
                </p>
              )}
            </Show>
            <div class="signin-actions">
              <Show when={n().kind === "taken"}>
                <button type="button" class="quiet small" onClick={() => void useExisting()}>
                  Sign in to it instead
                </button>
              </Show>
              <button type="button" class="quiet small" onClick={dismiss}>
                OK
              </button>
            </div>
          </Callout>
        </div>
      )}
    </Show>
  );
}
