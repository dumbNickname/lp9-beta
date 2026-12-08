import { createEffect, createSignal, Match, onSettled, Show, Switch } from "solid-js";
import UnlockCode from "~/components/UnlockCode";
import {
  askForKeys,
  cancelMyRequest,
  checkMyRequest,
  friendlyAskError,
  myRequest,
  type AskState,
} from "~/lib/stores/keyRequests";
import { missingKeys, vaultStatus } from "~/lib/stores/vault";
import { useFocusRefresh } from "~/lib/useFocusRefresh";

interface Props {
  relationshipId: string;
  partnerName: string | null;
  // This pair's notes are locked on this device (partner can help).
  pairLocked: boolean;
}

const POLL_MS = 3000;

const END_TEXT: Record<Exclude<AskState, "waiting" | "comparing">, string> = {
  done: "Notes unlocked on this device.",
  denied: "Request denied. Nothing was shared.",
  expired: "The request expired. Ask again when the other device is at hand.",
  closed: "The request was closed somewhere else. Nothing was stored. Ask again if that wasn't you.",
  failed: "That answer didn't check out. Nothing was stored. Please ask again.",
};

const live = (s: AskState | undefined) => s === "waiting" || s === "comparing";

// Asking side of unlock by approval (PRD-61): a signed-in device that
// lacks pair keys asks another own device or the partner.
export default function UnlockRequest(props: Props) {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");

  onSettled(() => void checkMyRequest().catch(() => undefined));
  useFocusRefresh(checkMyRequest);
  createEffect(
    () => live(myRequest()?.state),
    (on) => {
      if (!on) return;
      const t = setInterval(() => void checkMyRequest().catch(() => undefined), POLL_MS);
      return () => clearInterval(t);
    },
  );

  const offer = () => vaultStatus() !== "off" && missingKeys() > 0;
  const partner = () => props.partnerName || "your partner";

  const ask = async (relId: string | null) => {
    if (busy()) return;
    setBusy(true);
    setError("");
    try {
      await askForKeys(relId);
    } catch (err) {
      setError(friendlyAskError(err));
    } finally {
      setBusy(false);
    }
  };

  const helper = () => (myRequest()?.relId ? partner() : "your other device");

  return (
    <Show when={myRequest() || offer()}>
      <section class="card unlock-request" aria-live="polite">
        <Switch>
          <Match when={myRequest()?.state === "waiting"}>
            <h2 class="vault-title">Waiting for {helper()}</h2>
            <p class="vault-line">
              {myRequest()?.relId
                ? `Ask ${partner()} to open the app and tap "Show pictures".`
                : 'Open the app on a device that shows your notes and tap "Show pictures".'}
            </p>
            <div class="vault-actions">
              <button type="button" class="quiet small" onClick={() => void cancelMyRequest()}>
                Cancel
              </button>
            </div>
          </Match>
          <Match when={myRequest()?.state === "comparing" && myRequest()?.code}>
            {(code) => (
              <>
                <h2 class="vault-title">Compare with {helper()}</h2>
                <p class="vault-line">Both screens should show these pictures. If they match, tap "They match" there.</p>
                <UnlockCode code={code()} />
                <div class="vault-actions">
                  <button type="button" class="quiet small" onClick={() => void cancelMyRequest()}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </Match>
          <Match when={myRequest()}>
            {(mine) => (
              <>
                <p class={mine().state === "done" ? "vault-done" : "error"} role="status">
                  {END_TEXT[mine().state as keyof typeof END_TEXT]}
                </p>
                <div class="vault-actions">
                  <button type="button" class="quiet small" onClick={() => void cancelMyRequest()}>
                    {mine().state === "done" ? "Close" : "OK"}
                  </button>
                </div>
              </>
            )}
          </Match>
          <Match when={offer()}>
            <h2 class="vault-title">
              {vaultStatus() === "locked" ? "No passkey at hand?" : "Unlock with another device"}
            </h2>
            <p class="vault-line">Another device of yours, or your partner, can unlock your notes here.</p>
            <Show when={error()}>
              <p class="error" role="alert">{error()}</p>
            </Show>
            <div class="vault-actions">
              <button type="button" class="quiet" disabled={busy()} onClick={() => void ask(null)}>
                Ask my other device
              </button>
              <Show when={props.pairLocked}>
                <button
                  type="button"
                  class="quiet"
                  disabled={busy()}
                  onClick={() => void ask(props.relationshipId)}
                >
                  Ask {partner()}
                </button>
              </Show>
            </div>
          </Match>
        </Switch>
      </section>
    </Show>
  );
}
