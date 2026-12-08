import { createEffect, createSignal, For, Match, onSettled, Show, Switch } from "solid-js";
import UnlockCode from "~/components/UnlockCode";
import {
  approveRequest,
  denyRequest,
  friendlyHelpError,
  helpRequests,
  refreshHelpRequests,
  SEVERAL_TEXT,
  severalFrom,
  startCheck,
  type HelpRequest,
} from "~/lib/stores/keyRequests";
import { user } from "~/lib/session";
import { useFocusRefresh } from "~/lib/useFocusRefresh";

interface Props {
  relationshipId: string;
  partnerName: string | null;
}

const IDLE_MS = 15_000;
const FAST_MS = 2500;

function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  return min < 1 ? "just now" : `${min} min ago`;
}

const refresh = () => {
  if (document.visibilityState === "visible") void refreshHelpRequests().catch(() => undefined);
};

// Helping side of unlock by approval (PRD-61): above the tabs while a
// request this device can answer is live.
export default function ApproveRequest(props: Props) {
  const [now, setNow] = createSignal(Date.now());
  const waitingReveal = () => helpRequests().some((r) => r.phase === "mine" && !r.code);
  onSettled(() => refresh());
  useFocusRefresh(refreshHelpRequests);
  createEffect(waitingReveal, (fast) => {
    const t = setInterval(() => {
      setNow(Date.now());
      refresh();
    }, fast ? FAST_MS : IDLE_MS);
    return () => clearInterval(t);
  });

  return (
    <For each={helpRequests()}>
      {(req) => (
        <ApproveOne req={req} now={now()} relationshipId={props.relationshipId} partnerName={props.partnerName} />
      )}
    </For>
  );
}

function ApproveOne(props: { req: HelpRequest; now: number; relationshipId: string; partnerName: string | null }) {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const own = () => props.req.requester === user()?.id;
  const who = () =>
    own()
      ? "New device"
      : props.req.relationshipId === props.relationshipId && props.partnerName
        ? `${props.partnerName}'s new device`
        : "Your partner's new device";
  const several = () => severalFrom(props.req);

  const act = async (fn: (r: HelpRequest) => Promise<void>) => {
    if (busy()) return;
    setBusy(true);
    setError("");
    try {
      await fn(props.req);
    } catch (err) {
      setError(friendlyHelpError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section class="card approve-request" aria-live="polite">
      <h2 class="vault-title">{who()} asks to unlock notes</h2>
      <p class="vault-line">
        {props.req.deviceLabel}, {ago(props.req.createdAt, props.now)}.
      </p>
      <Switch>
        <Match when={several()}>
          <p class="error" role="alert">{SEVERAL_TEXT}</p>
        </Match>
        <Match when={props.req.phase === "new"}>
          <p class="vault-line">
            {own() ? "Only go on if you just asked on that device." : "Only go on if they just asked on their new device."}
          </p>
        </Match>
        <Match when={props.req.phase === "mine" && props.req.code}>
          {(code) => (
            <>
              <p class="vault-line">Only say yes if the new device shows the same pictures.</p>
              <UnlockCode code={code()} />
            </>
          )}
        </Match>
        <Match when={props.req.phase === "mine"}>
          <p class="vault-line">Waiting for the new device...</p>
        </Match>
        <Match when={props.req.phase === "elsewhere"}>
          <p class="vault-line">Another screen is checking this request. Deny it if that isn't you.</p>
        </Match>
        <Match when={props.req.phase === "bad"}>
          <p class="error" role="alert">This request doesn't check out. Deny it.</p>
        </Match>
      </Switch>
      <Show when={error()}>
        <p class="error" role="alert">{error()}</p>
      </Show>
      <div class="vault-actions">
        <Show when={!several() && props.req.phase === "new"}>
          <button type="button" disabled={busy()} onClick={() => void act(startCheck)}>
            Show pictures
          </button>
        </Show>
        <Show when={!several() && props.req.phase === "mine" && props.req.code}>
          <button type="button" disabled={busy()} onClick={() => void act(approveRequest)}>
            They match
          </button>
        </Show>
        <button type="button" class="quiet" disabled={busy()} onClick={() => void act(denyRequest)}>
          Deny
        </button>
      </div>
    </section>
  );
}
