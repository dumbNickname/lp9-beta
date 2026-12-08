import { supabase } from "~/lib/supabase";
import { AUTH_INTENT_KEY, type AuthIntent } from "~/lib/session";
import { removeLocal, writeLocal } from "~/lib/storage";

// Sign-in actions (PRD-59). "link" upgrades the current anonymous user
// and keeps its id; "signin" replaces it with an existing account.
export type AuthFailure = "taken" | "bad_code" | "rate" | "no_account" | "bad_email" | "failed";

const FAILURES: Record<string, AuthFailure> = {
  email_exists: "taken",
  identity_already_exists: "taken",
  user_already_exists: "taken",
  otp_expired: "bad_code",
  over_email_send_rate_limit: "rate",
  over_request_rate_limit: "rate",
  otp_disabled: "no_account",
  signup_disabled: "no_account",
  user_not_found: "no_account",
  email_address_invalid: "bad_email",
  validation_failed: "bad_email",
};

export function authFailure(err: unknown): AuthFailure {
  const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
  return FAILURES[code] ?? "failed";
}

export const CODE_LENGTH = 6;

function returnUrl(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL || "/"}app`;
}

// Leaves the page on success (the browser goes to Google).
export async function startGoogle(intent: AuthIntent): Promise<AuthFailure | null> {
  writeLocal(AUTH_INTENT_KEY, intent);
  const args = { provider: "google" as const, options: { redirectTo: returnUrl() } };
  const { error } =
    intent === "link"
      ? await supabase.auth.linkIdentity(args)
      : await supabase.auth.signInWithOAuth(args);
  if (!error) return null;
  removeLocal(AUTH_INTENT_KEY);
  return authFailure(error);
}

export async function sendEmailCode(email: string, intent: AuthIntent): Promise<AuthFailure | null> {
  const { error } =
    intent === "link"
      ? await supabase.auth.updateUser({ email })
      : await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  return error ? authFailure(error) : null;
}

export async function verifyEmailCode(
  email: string,
  token: string,
  intent: AuthIntent,
): Promise<AuthFailure | null> {
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: intent === "link" ? "email_change" : "email",
  });
  return error ? authFailure(error) : null;
}
