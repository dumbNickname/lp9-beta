import { For, Show } from "solid-js";
import HeartIcon from "~/components/HeartIcon";
import { GiftIcon, SparkIcon } from "~/components/Icons";
import type { StarterState, StarterStep } from "~/lib/starterPath";
import { unit } from "~/lib/look";

interface Props {
  state: StarterState;
  partnerName: string;
  onGo: (step: StarterStep) => void;
  onHide: () => void;
}

// Three stops, one per world, in the same colours and icons as the tab
// bar, so the path also teaches where things live.
export default function StarterPath(props: Props) {
  const steps = () =>
    [
      { key: "give", label: `Send a ${unit(1)}`, icon: () => <HeartIcon filled /> },
      { key: "mine", label: "Make a wish", icon: () => <SparkIcon /> },
      { key: "theirs", label: "Say yes to a wish", icon: () => <GiftIcon /> },
    ] as const;
  const waiting = (k: StarterStep) => k === "theirs" && !props.state.theirs && !props.state.theirsReady;
  const next = () => steps().find((s) => !props.state[s.key])?.key;
  return (
    <section class="starter" aria-labelledby="starter-title">
      <div class="starter-head">
        <h2 id="starter-title" class="starter-title">
          First steps with {props.partnerName}
        </h2>
        <button
          type="button"
          class="starter-hide link-button"
          aria-label="Hide first steps"
          onClick={() => props.onHide()}
        >
          Hide
        </button>
      </div>
      <ol class="starter-path">
        <For each={steps()}>
          {(s) => {
            const done = () => props.state[s.key];
            return (
              <li class={["starter-stop", `starter-stop--${s.key}`, { "is-done": done(), "is-next": next() === s.key }]}>
                <button
                  type="button"
                  class="starter-go"
                  onClick={() => props.onGo(s.key)}
                  aria-current={next() === s.key ? "step" : undefined}
                  aria-label={`${s.label}${done() ? ", done" : waiting(s.key) ? `, when ${props.partnerName} adds one` : ""}`}
                >
                  <span class="starter-dot" aria-hidden="true">
                    <Show when={done()} fallback={s.icon()}>
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </Show>
                  </span>
                  <span class="starter-label" aria-hidden="true">
                    {s.label}
                    <Show when={waiting(s.key)}>
                      <span class="starter-wait">when {props.partnerName} adds one</span>
                    </Show>
                  </span>
                </button>
              </li>
            );
          }}
        </For>
      </ol>
    </section>
  );
}
