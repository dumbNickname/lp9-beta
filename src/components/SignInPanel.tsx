import { createSignal, onCleanup, Show } from "solid-js";
import { confirmSheet } from "~/components/ConfirmSheet";
import {
  type AuthFailure,
  CODE_LENGTH,
  sendEmailCode,
  startGoogle,
  verifyEmailCode,
} from "~/lib/account";
import { type AuthIntent, isAnonymous } from "~/lib/session";
import { relationships } from "~/lib/stores/relationship";

export const MESSAGES: Record<AuthFailure, string> = {
  taken: "That email already has its own account.",
  bad_code: "That code didn't work. Check it, or send a new one.",
  rate: "Too many tries. Wait a few minutes and try again.",
  no_account: "No account uses that email yet.",
  bad_email: "That doesn't look like an email address.",
  failed: "Something went wrong. Please try again.",
};

const RESEND_SECONDS = 60;

// Signing in replaces this device's anonymous user (D-59.3): warn when
// that user has a pair, since it is left behind (no merging). Pairs are
// loaded by then: onboarding means no pair, and Settings and the footer
// show only after the first relationship load.
export async function confirmSwitch(): Promise<boolean> {
  if (!isAnonymous() || relationships().length === 0) return true;
  return confirmSheet({
    title: "Leave this device's pair?",
    body:
      "This device has a pair that isn't saved to an account. Signing in to another account leaves it behind.",
    confirmLabel: "Switch anyway",
    tone: "danger",
  });
}

export async function signInWithGoogle(): Promise<AuthFailure | null> {
  if (!(await confirmSwitch())) return null;
  return startGoogle("signin");
}

export function GoogleLogo() {
  return (
    <svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

interface Props {
  intent: AuthIntent;
}

type Step = "choose" | "email" | "code";

// Google button + passwordless email code (D-59.7). "link" keeps the
// current account; "signin" switches to an existing one, and the session
// listener reloads so every store starts clean for that user (D-59.8).
export default function SignInPanel(props: Props) {
  // eslint-disable-next-line solid/reactivity -- initial intent only
  const [intent, setIntent] = createSignal<AuthIntent>(props.intent);
  const [step, setStep] = createSignal<Step>("choose");
  const [email, setEmail] = createSignal("");
  const [code, setCode] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [failure, setFailure] = createSignal<AuthFailure | null>(null);
  const [resendIn, setResendIn] = createSignal(0);
  let timer: ReturnType<typeof setInterval> | undefined;
  onCleanup(() => clearInterval(timer));

  const startResendTimer = () => {
    clearInterval(timer);
    setResendIn(RESEND_SECONDS);
    let left = RESEND_SECONDS;
    timer = setInterval(() => {
      left -= 1;
      if (left <= 0) clearInterval(timer);
      setResendIn(Math.max(0, left));
    }, 1000);
  };

  const run = async (task: () => Promise<AuthFailure | null>): Promise<boolean> => {
    setBusy(true);
    setFailure(null);
    try {
      const failed = await task();
      setFailure(failed);
      return failed === null;
    } catch {
      setFailure("failed");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const google = () => {
    const linking = intent() === "link";
    return run(() => (linking ? startGoogle("link") : signInWithGoogle()));
  };

  // `which` is passed in: Solid 2 reads lag writes until the next flush.
  const send = async (e?: Event, which: AuthIntent = intent()) => {
    e?.preventDefault();
    const address = email().trim();
    if (!address) return;
    if (which === "signin" && !(await confirmSwitch())) return;
    if (await run(() => sendEmailCode(address, which))) {
      setCode("");
      setStep("code");
      startResendTimer();
    }
  };

  const verify = async (e: Event) => {
    e.preventDefault();
    const token = code().replace(/\D/g, "");
    if (token.length !== CODE_LENGTH) {
      setFailure("bad_code");
      return;
    }
    const which = intent();
    const address = email().trim();
    // Link keeps the user and the UI flips to signed in; sign-in brings a
    // new user, and the session listener wipes this device and reloads.
    await run(() => verifyEmailCode(address, token, which));
  };

  // Linking an email that already has an account: offer that account.
  const useExisting = () => {
    setIntent("signin");
    void send(undefined, "signin");
  };

  return (
    <div class="signin-panel">
      <Show when={step() === "choose"}>
        <div class="signin-choices">
          <button type="button" class="signin-google" disabled={busy()} onClick={() => void google()}>
            <GoogleLogo />
            Continue with Google
          </button>
          <button type="button" class="quiet" disabled={busy()} onClick={() => setStep("email")}>
            Use email
          </button>
        </div>
      </Show>

      <Show when={step() === "email"}>
        <form class="signin-form" onSubmit={(e) => void send(e)}>
          <label class="signin-field">
            <span>Email</span>
            <input
              type="email"
              autocomplete="email"
              inputmode="email"
              required
              value={email()}
              onInput={(e) => setEmail(e.currentTarget.value)}
            />
          </label>
          <p class="settings-value">We email you a {CODE_LENGTH}-digit code. No password.</p>
          <div class="signin-actions">
            <button type="submit" disabled={busy()}>
              {busy() ? "Sending..." : "Send code"}
            </button>
            <button type="button" class="quiet small" disabled={busy()} onClick={() => setStep("choose")}>
              Back
            </button>
          </div>
        </form>
      </Show>

      <Show when={step() === "code"}>
        <form class="signin-form" onSubmit={(e) => void verify(e)}>
          <p class="settings-value">
            Check your inbox: we sent a code to <strong>{email().trim()}</strong>.
          </p>
          <label class="signin-field">
            <span>Code</span>
            <input
              type="text"
              autocomplete="one-time-code"
              inputmode="numeric"
              required
              value={code()}
              onInput={(e) => setCode(e.currentTarget.value)}
            />
          </label>
          <div class="signin-actions">
            <button type="submit" disabled={busy()}>
              {busy() ? "Checking..." : intent() === "link" ? "Save account" : "Sign in"}
            </button>
            <button
              type="button"
              class="quiet small"
              disabled={busy() || resendIn() > 0}
              onClick={() => void send()}
            >
              {resendIn() > 0 ? `Resend in ${resendIn()} s` : "Resend code"}
            </button>
            <button type="button" class="quiet small" disabled={busy()} onClick={() => setStep("email")}>
              Different email
            </button>
          </div>
        </form>
      </Show>

      <Show when={failure()}>
        {(f) => (
          <div class="signin-error" role="alert">
            <p class="error">{MESSAGES[f()]}</p>
            <Show when={f() === "taken" && intent() === "link" && step() !== "choose"}>
              <button type="button" class="quiet small" onClick={useExisting}>
                Sign in to it instead
              </button>
            </Show>
          </div>
        )}
      </Show>
    </div>
  );
}
