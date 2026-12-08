import { createEffect, createMemo, createSignal, onCleanup, onSettled, Show } from "solid-js";
import AppBar from "~/components/AppBar";
import ForPartner from "~/components/ForPartner";
import HeartComposer from "~/components/HeartComposer";
import HeartsFeed from "~/components/HeartsFeed";
import DailyPrompt from "~/components/DailyPrompt";
import { localDateString } from "~/lib/format/date";
import MyWishes from "~/components/MyWishes";
import Garland from "~/components/Garland";
import NoteJar from "~/components/NoteJar";
import StarterPath from "~/components/StarterPath";
import Together from "~/components/Together";
import { hideStarter, starterDone, starterHidden, starterState } from "~/lib/starterPath";
import { almanacUnlocked, garlandUnlocked, jarUnlocked, weekWarmth } from "~/lib/together";
import PairBadge from "~/components/PairBadge";
import RecoveryPassword from "~/components/RecoveryPassword";
import SettingsPage from "~/components/SettingsPage";
import VaultCard from "~/components/VaultCard";
import ApproveRequest from "~/components/ApproveRequest";
import UnlockRequest from "~/components/UnlockRequest";
import { keysTick, vaultStatus } from "~/lib/stores/vault";
import GuidePage from "~/components/GuidePage";
import TabBar, { type Page, type Tab, readPage, readTab, writeTab } from "~/components/TabBar";
import { createFetched } from "~/lib/createFetched";
import { getDisplayName } from "~/lib/data/profile";
import type { Relationship } from "~/lib/data/types";
import { otherMember } from "~/lib/relationship";
import {
  relationships,
  selectRelationship,
  setAddingPartner,
} from "~/lib/stores/relationship";
import { coupons, couponsLoaded, refreshCoupons, refreshCurrentCoupons, resetCoupons } from "~/lib/stores/coupons";
import { claims, myEscrow, refreshClaims, resetClaims } from "~/lib/stores/claims";
import {
  feed,
  hasCommentKey,
  mySpendable,
  pointsLoaded,
  refreshPoints,
  resetPoints,
  usePointsFocusRefresh,
} from "~/lib/stores/points";
import { lookFor, setLook, units } from "~/lib/look";
import { pairKinds } from "~/lib/kinds";

interface Props {
  relationship: Relationship;
  userId: string;
  displayName: string;
}

export default function Dashboard(props: Props) {
  const partnerId = () => otherMember(props.relationship, props.userId);
  // Re-fetched on tab focus so a partner's rename shows up (PRD-34).
  const [partnerTick, setPartnerTick] = createSignal(0);
  const { value: partnerNameRes } = createFetched(
    () => ({ id: partnerId(), tick: partnerTick() }),
    ({ id }) => getDisplayName(id).catch(() => null),
  );
  const partnerName = () => partnerNameRes() || "your partner";

  // Names for every pair on this account (switcher, PRD-43).
  const { value: pairNames } = createFetched(
    () => ({
      pairs: relationships().map((r) => ({
        id: r.id,
        other: otherMember(r, props.userId),
      })),
      tick: partnerTick(),
    }),
    async ({ pairs }) => {
      const entries = await Promise.all(
        pairs.map(async (p) => {
          const n = await getDisplayName(p.other).catch(() => null);
          return [p.id, n || "Someone"] as const;
        }),
      );
      return new Map(entries);
    },
  );
  const pairs = () =>
    relationships().map((r) => ({ id: r.id, partnerName: pairNames()?.get(r.id) ?? "…" }));

  const [restoring, setRestoring] = createSignal(false);

  // Mounted fresh per relationship (keyed in routes/app.tsx): clear the
  // previous pair's module-level store data before fetching (PRD-43).
  resetPoints();
  resetCoupons();
  resetClaims();

  // Keyed by id: a refreshed relationship object must not refetch everything.
  const relId = createMemo(() => props.relationship.id);
  createEffect(
    () => lookFor(pairKinds(props.relationship)),
    (next) => setLook(next),
  );
  onCleanup(() => setLook("couple"));

  createEffect(
    () => [relId(), props.userId] as const,
    ([relId, userId]) => {
      void refreshPoints(relId, userId);
      void refreshClaims(relId);
      void refreshCoupons(relId);
    },
  );

  // Things waiting on me: drafts to approve + claims to answer/deliver.
  const waitingOnMe = () =>
    coupons().filter((c) => c.giver_id === props.userId && c.status === "draft").length +
    claims().filter(
      (c) => c.deliverer_id === props.userId && (c.status === "pending" || c.status === "accepted"),
    ).length;
  usePointsFocusRefresh();
  // Keys arrived from the passkey vault: decrypt the notes again.
  // Baseline at mount: only later arrivals refresh.
  let seenTick = keysTick();
  createEffect(
    () => keysTick(),
    (tick) => {
      if (tick === seenTick) return;
      seenTick = tick;
      void refreshPoints(relId(), props.userId);
    },
  );

  const balance = () => mySpendable(props.userId);
  const escrow = () => myEscrow(props.userId);

  // Tabs synced to location.hash (D-39.1, PRD-49). `#pair=` deep links are
  // consumed by PairFlow before the dashboard ever mounts.
  const [tab, setTab] = createSignal<Tab>(readTab());
  const selectTab = (t: Tab) => {
    setPage(null);
    setTab(t);
    writeTab(t);
    if (t !== "give") {
      refreshCurrentCoupons();
      void refreshClaims(props.relationship.id);
    }
    if (typeof window !== "undefined") window.scrollTo?.({ top: 0 });
  };
  const starter = createMemo(() => starterState(feed(), coupons(), props.userId));
  // Re-read on pair switch; the tick re-reads after a hide on this pair.
  const [hideTick, setHideTick] = createSignal(0);
  const [cue, setCue] = createSignal<string>();
  const starterOff = () => (hideTick(), starterHidden(relId()));
  const goStarter = (step: "give" | "mine" | "theirs") => {
    if (step !== "give") return selectTab(step);
    const box = document.querySelector<HTMLTextAreaElement>(".composer textarea");
    box?.focus();
    box?.scrollIntoView({ block: "center" });
  };
  const [editingName, setEditingName] = createSignal(false);
  const [page, setPage] = createSignal<Page | null>(readPage());
  const settings = () => page() !== null;
  const openPage = (p: Page) => {
    setPage(p);
    writeTab(p);
    if (typeof window !== "undefined") window.scrollTo?.({ top: 0 });
  };
  const closePage = () => {
    setPage(null);
    writeTab(tab());
  };
  onSettled(() => {
    const onHash = () => {
      const p = readPage();
      setPage(p);
      if (!p) setTab(readTab());
    };
    const onFocus = () => {
      if (document.visibilityState !== "visible") return;
      setPartnerTick((t) => t + 1);
      void refreshClaims(props.relationship.id);
      if (tab() !== "give") refreshCurrentCoupons();
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("visibilitychange", onFocus);
    };
  });
  const greeting = () => {
    const h = new Date().getHours();
    return h < 5 ? "Hello" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  };
  const myWaiting = () =>
    claims().filter((c) => c.claimer_id === props.userId && c.status === "accepted").length;

  return (
    <div class={["dashboard", { [`dashboard--${tab()}`]: true }]} data-warmth={weekWarmth(feed())}>
      <AppBar
        myName={props.displayName}
        partnerName={partnerName()}
        pairs={pairs()}
        currentId={props.relationship.id}
        balance={balance()}
        escrow={escrow()}
        onSwitch={(id) => selectRelationship(id)}
        onNewPair={() => setAddingPartner(true)}
        onEditName={() => setEditingName(true)}
        onOpenSettings={() => openPage("settings")}
        onOpenGuide={() => openPage("guide")}
        privacyHint={!settings() && tab() === "give" && feed().some((f) => !!f.comment)}
      />

      <Show when={page() === "guide"}>
        <GuidePage partnerName={partnerName()} onBack={closePage} onGo={selectTab} />
      </Show>

      <Show when={page() === "settings"}>
        <SettingsPage
          myName={props.displayName}
          partnerName={partnerNameRes() ?? null}
          relationshipId={props.relationship.id}
          onBack={closePage}
          onNewPair={() => setAddingPartner(true)}
        />
      </Show>

      <TabBar
        tab={settings() ? ("none" as Tab) : tab()}
        onSelect={selectTab}
        partnerName={partnerName()}
        mineBadge={myWaiting()}
        theirsBadge={waitingOnMe()}
      />

      <Show when={editingName()}>
        <div class="card">
          <PairBadge
            myName={props.displayName}
            partnerName={partnerNameRes() ?? null}
            startEditing
            onDone={() => setEditingName(false)}
          />
        </div>
      </Show>

      {/* Another device asks this one for note keys (PRD-61): any tab. */}
      <ApproveRequest relationshipId={props.relationship.id} partnerName={partnerNameRes() ?? null} />

      {/* Locked notes on a signed-in device: the passkey opens them. */}
      <Show when={restoring() && vaultStatus() === "locked"}>
        <VaultCard place="pair" />
      </Show>
      <Show when={restoring()}>
        <div class="card">
          <RecoveryPassword
            mode="restore"
            relationshipId={props.relationship.id}
            onDone={() => {
              setRestoring(false);
              void refreshPoints(props.relationship.id, props.userId);
            }}
          />
          <button type="button" class="quiet small" onClick={() => setRestoring(false)}>
            Cancel
          </button>
        </div>
      </Show>

      <Show when={!settings() && tab() === "give"}>
        <div id="panel-give" role="tabpanel" aria-labelledby="tab-give" class="world world--give">
          <div class="world-main">
            <p class="eyebrow greeting">
              {greeting()}, {props.displayName}.
            </p>
            <VaultCard place="home" />
            <UnlockRequest
              relationshipId={props.relationship.id}
              partnerName={partnerNameRes() ?? null}
              pairLocked={hasCommentKey() === false}
            />
            <Show when={pointsLoaded() && couponsLoaded() && !starterOff() && !starterDone(starter())}>
              <StarterPath
                state={starter()}
                partnerName={partnerName()}
                onGo={goStarter}
                onHide={() => {
                  hideStarter(relId());
                  setHideTick((n) => n + 1);
                }}
              />
            </Show>
            <DailyPrompt
              relationshipId={props.relationship.id}
              date={localDateString()}
              onUse={setCue}
            />
            <HeartComposer
              cue={cue()}
              relationshipId={props.relationship.id}
              userId={props.userId}
              partnerName={partnerName()}
              hasKey={hasCommentKey() !== false}
              onRestoreKey={() => setRestoring(true)}
            />
            <Show when={garlandUnlocked(feed())}>
              <Garland feed={feed()} userId={props.userId} partnerName={partnerName()} />
            </Show>
          </div>
          <div class="world-side">
            <Show when={jarUnlocked(feed(), props.userId)}>
              <NoteJar feed={feed()} userId={props.userId} partnerName={partnerName()} />
            </Show>
            <Show
              when={almanacUnlocked(feed())}
              fallback={
                <Show when={feed().length > 0}>
                  <p class="together-soon">
                    <strong>Our little almanac</strong> opens once you have both sent {units()}, on seven different days.
                  </p>
                </Show>
              }
            >
              <Together feed={feed()} userId={props.userId} partnerName={partnerName()} />
            </Show>
            <HeartsFeed
              relationshipId={props.relationship.id}
              userId={props.userId}
              partnerName={partnerName()}
              onRestoreKey={() => setRestoring(true)}
              onOpenGuide={() => openPage("guide")}
            />
          </div>
        </div>
      </Show>

      <Show when={!settings() && tab() === "mine"}>
        <div id="panel-mine" role="tabpanel" aria-labelledby="tab-mine">
          <MyWishes
            relationship={props.relationship}
            userId={props.userId}
            partnerName={partnerName()}
            balance={balance()}
          />
        </div>
      </Show>

      <Show when={!settings() && tab() === "theirs"}>
        <div id="panel-theirs" role="tabpanel" aria-labelledby="tab-theirs">
          <ForPartner
            relationship={props.relationship}
            userId={props.userId}
            partnerName={partnerName()}
          />
        </div>
      </Show>
    </div>
  );
}
