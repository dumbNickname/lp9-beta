import { createSignal, Show } from "solid-js";
import { confirmSheet } from "~/components/ConfirmSheet";
import { isAnonymous, resetAccount } from "~/lib/session";
import { units } from "~/lib/look";

// Anonymous: reset starts a new user. Signed in: sign out keeps the
// account on the server (D-59.5). Same local wipe either way.
const ANON = {
  label: "Start fresh",
  value: "For testing, or handing this device to someone else.",
  button: "Reset device",
  busy: "Resetting...",
  sheet: {
    title: "Reset this device?",
    body: "This clears your keys on this device and signs you out, so you start fresh as a new anonymous user. Your partner keeps their account. You can't get back into this one.",
    confirmLabel: "Reset device",
    tone: "danger" as const,
  },
};
const SIGNED = {
  label: "Sign out",
  value: "Clears this device. Your account stays.",
  button: "Sign out on this device",
  busy: "Signing out...",
  sheet: {
    title: "Sign out on this device?",
    body: "Your account and pairs stay saved; sign in again to get them back. Note keys stay with your devices, not our server: if this is your one device and you have no passkey, your notes stay locked for good.",
    confirmLabel: "Sign out",
  },
};

// "This device" settings (PRD-45): honest data note, and reset
// (anonymous) or sign out (signed in).
export default function DeviceSettings() {
  const copy = () => (isAnonymous() ? ANON : SIGNED);
  const [resetting, setResetting] = createSignal(false);

  const reset = async () => {
    const ok = await confirmSheet(copy().sheet);
    if (!ok) return;
    setResetting(true);
    await resetAccount();
    if (typeof window !== "undefined") window.location.reload();
  };

  return (
    <section class="settings" aria-labelledby="device-title">
        <div class="card settings-panel">
          <h2 id="device-title" class="templates-title">This device</h2>
          <Show
            when={isAnonymous()}
            fallback={
              <p class="settings-note">
                Notes are end-to-end encrypted; their keys live on your devices,
                never on our server.
              </p>
            }
          >
            <p class="settings-note">
              You're using the app without an account. Your {units()} and coupons are
              stored on our server, but only this browser can get to them — clearing
              it or switching devices means starting over. Notes are end-to-end
              encrypted; the key lives here.
            </p>
          </Show>

          <div class="settings-row settings-danger">
            <div>
              <p class="settings-label">{copy().label}</p>
              <p class="settings-value">{copy().value}</p>
            </div>
            <button
              type="button"
              class="quiet small"
              onClick={() => void reset()}
              disabled={resetting()}
            >
              {resetting() ? copy().busy : copy().button}
            </button>
          </div>
        </div>
    </section>
  );
}
