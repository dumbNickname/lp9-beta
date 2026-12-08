import { Show, createEffect, createSignal, onSettled } from "solid-js";
import { APP_NAME } from "~/constants";
import { loading as sessionLoading, user } from "~/lib/session";
import { syncVault, vaultStatus } from "~/lib/stores/vault";
import {
  profile,
  profileLoading,
  refreshProfile,
  useProfileFocusRefresh,
} from "~/lib/stores/profile";
import {
  addingPartner,
  justPaired,
  relationship,
  relationships,
  relationshipLoading,
  refreshRelationship,
  setAddingPartner,
  setJustPaired,
  useRelationshipFocusRefresh,
} from "~/lib/stores/relationship";
import { captureInviteFromUrl, pendingJoin } from "~/lib/pairing/pendingJoin";
import PairedMoment from "~/components/PairedMoment";
import Onboarding from "~/components/Onboarding";
import PairFlow from "~/components/PairFlow";
import RecoveryPassword from "~/components/RecoveryPassword";
import ConfirmHost from "~/components/ConfirmSheet";
import Dashboard from "~/components/Dashboard";
import AppLoading from "~/components/AppLoading";
import AccountCard from "~/components/AccountCard";
import AuthNoticeBar from "~/components/AuthNoticeBar";
import DeviceSettings from "~/components/DeviceSettings";
import { markRecoveryPrompted, wasRecoveryPrompted } from "~/lib/recoveryPrompted";

export default function AppShell() {
  // Grab a `#pair=` invite before anything else can drop it (onboarding,
  // remounts). PairFlow reads it from the pendingJoin signal.
  onSettled(() => {
    captureInviteFromUrl();
  });
  // Already paired and opening someone's invite: go straight to the
  // new-pair flow, which lands on the confirm step.
  createEffect(
    () => !!(pendingJoin() && relationship() && !relationshipLoading()),
    (join) => {
      if (join) setAddingPartner(true);
    },
  );

  // Solid 2 renders before effects in the same flush: without this gate the
  // first frame after sign-in would mount Onboarding before the profile
  // fetch has even flagged itself as loading.
  const [fetchStarted, setFetchStarted] = createSignal(false);
  createEffect(
    () => user(),
    (u) => {
      if (u) {
        void refreshProfile();
        void refreshRelationship();
        // Upgrading to a kept account keeps the same pairs: refresh the
        // vault state now, not at the next throttled pair refresh.
        void syncVault();
        setFetchStarted(true);
      }
    },
  );
  useProfileFocusRefresh();
  useRelationshipFocusRefresh();

  // Whether the recovery overlay is currently dismissed for the active
  // relationship. Recomputed when the active relationship changes.
  const [recoveryDone, setRecoveryDone] = createSignal(() => {
    const rel = relationship();
    return rel ? wasRecoveryPrompted(rel.id) : true;
  });

  const dismissRecovery = (relId: string) => {
    markRecoveryPrompted(relId);
    setRecoveryDone(true);
  };

  // True while any first-load gate below is pending (mirrors them exactly).
  // One loader instance spans all gates, so the heartbeat never restarts,
  // and the "This device" footer stays hidden under it.
  const firstLoading = () =>
    sessionLoading() ||
    !user() ||
    !fetchStarted() ||
    profileLoading() ||
    (!!profile()?.display_name && relationshipLoading());

  return (
    <main class="app-main">
      <h1 class="visually-hidden">{APP_NAME}</h1>
      <Show when={firstLoading()}>
        <AppLoading />
      </Show>
      <Show when={!firstLoading()}>
        <AuthNoticeBar />
      </Show>
      <Show when={!sessionLoading() && user() && fetchStarted()}>
        <Show when={!profileLoading()}>
          <Show when={profile()?.display_name} fallback={<Onboarding />}>
            <Show when={!relationshipLoading()}>
              <Show when={relationship() && !addingPartner()} fallback={
                <>
                  <Show when={relationship()}>
                    <div class="adding-partner-bar">
                      <p class="eyebrow">New pair — a separate notebook</p>
                      <button type="button" class="quiet small" onClick={() => setAddingPartner(false)}>
                        Back to my pair
                      </button>
                    </div>
                  </Show>
                  <PairFlow />
                </>
              }>
                <Show when={justPaired() === relationship()?.id}>
                  <PairedMoment
                    myName={profile()!.display_name!}
                    relationship={relationship()!}
                    userId={user()!.id}
                    onDone={() => setJustPaired(null)}
                  />
                </Show>
                {/* Once the passkey vault holds the keys it replaces this (D-60.8). */}
                <Show when={vaultStatus() !== "ready" && !recoveryDone() && justPaired() !== relationship()?.id}>
                  <RecoveryPassword
                    mode="set"
                    relationshipId={relationship()!.id}
                    onDone={() => dismissRecovery(relationship()!.id)}
                    onSkip={() => dismissRecovery(relationship()!.id)}
                  />
                </Show>
                {/* Keyed by id, not object: refreshes return new objects and
                    must not remount the dashboard (lost drafts/scroll). */}
                <Show when={relationship()?.id} keyed>
                  {(id: string) => (
                    <Dashboard
                      relationship={relationships().find((r) => r.id === id) ?? relationship()!}
                      userId={user()!.id}
                      displayName={profile()!.display_name!}
                    />
                  )}
                </Show>
              </Show>
            </Show>
          </Show>
        </Show>
      </Show>
      <Show when={!relationship() && !firstLoading()}>
        <footer class="app-reset">
          <details class="app-reset-details">
            <summary>This device</summary>
            {/* Onboarding has its own sign-in entry; linking needs a profile. */}
            <Show when={profile()?.display_name}>
              <AccountCard />
            </Show>
            <DeviceSettings relationshipId={null} />
          </details>
        </footer>
      </Show>
      <ConfirmHost />
    </main>
  );
}
