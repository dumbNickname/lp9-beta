import { createSignal, Show } from "solid-js";
import SignInPanel, { GoogleLogo } from "~/components/SignInPanel";
import { pendingJoin } from "~/lib/pairing/pendingJoin";
import { isAnonymous, user } from "~/lib/session";

// Settings "Account" (PRD-59): anonymous users can keep their account
// (Google or email code) or sign in to one they already have; signed-in
// users see how they are signed in. Sign out lives in "This device".
export default function AccountCard() {
  const [signingIn, setSigningIn] = createSignal(false);
  const viaGoogle = () => !!user()?.identities?.some((i) => i.provider === "google");

  return (
    <section class="card settings-panel" aria-labelledby="account-title">
      <h2 id="account-title" class="templates-title">Account</h2>
      <Show
        when={isAnonymous()}
        fallback={
          <div class="settings-row">
            <div>
              <p class="settings-label account-signed">
                <Show when={viaGoogle()}>
                  <GoogleLogo />
                </Show>
                Signed in{viaGoogle() ? " with Google" : ""}
              </p>
              <p class="settings-value">{user()?.email}</p>
              <p class="settings-value">
                Your pairs, hearts and wishes follow you to any device you sign in on.
                Notes are end-to-end encrypted, so on a new device they stay locked for now.
              </p>
              <p class="settings-value">To sign out, see This device below.</p>
            </div>
          </div>
        }
      >
        {/* A redirect would drop the invite key held in memory (D-59.4). */}
        <Show
          when={!pendingJoin()}
          fallback={<p class="settings-value">Finish joining first, then you can sign in.</p>}
        >
          <Show
            when={signingIn()}
            fallback={
              <>
                <p class="settings-value">
                  Sign in to keep your account and use it on any device.
                </p>
                <SignInPanel intent="link" />
                <button type="button" class="quiet small" onClick={() => setSigningIn(true)}>
                  I already have an account
                </button>
              </>
            }
          >
            <p class="settings-value">Sign in to the account you already have.</p>
            <SignInPanel intent="signin" />
            <button type="button" class="quiet small" onClick={() => setSigningIn(false)}>
              Back
            </button>
          </Show>
        </Show>
      </Show>
    </section>
  );
}
