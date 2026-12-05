import { For, Show } from "solid-js";
import type { Archetype } from "~/lib/data/types";
import { KINDS } from "~/lib/kinds";
import { lookFor, type Look } from "~/lib/look";

interface Props {
  value: Archetype[];
  onChange: (next: Archetype[]) => void;
  legend: string;
  disabled?: boolean;
  note?: string;
}

// Pick one or more kinds; the last one can't be switched off. Keeps the
// order picked, so the first pick stays the default idea set.
export default function KindPicker(props: Props) {
  const toggle = (k: Archetype) => {
    const on = props.value.includes(k);
    if (on && props.value.length === 1) return;
    props.onChange(on ? props.value.filter((x) => x !== k) : [...props.value, k]);
  };
  // A mix of couple and friends kinds: the first decides hearts or stars.
  const mixed = () =>
    props.value.includes("close_friends") && props.value.some((k) => k !== "close_friends");
  const pickLook = (l: Look) => {
    if (lookFor(props.value) === l) return;
    const friends = props.value.filter((k) => k === "close_friends");
    const rest = props.value.filter((k) => k !== "close_friends");
    props.onChange(l === "friends" ? [...friends, ...rest] : [...rest, ...friends]);
  };
  return (
    <fieldset class="kind-picker" disabled={props.disabled}>
      <legend class="kind-legend">{props.legend}</legend>
      <div class="kind-options">
        <For each={KINDS}>
          {(k) => (
            <button
              type="button"
              class={["kind-option", `kind-option--${k.value}`]}
              aria-pressed={props.value.includes(k.value) ? "true" : "false"}
              onClick={() => toggle(k.value)}
            >
              <span class="kind-check" aria-hidden="true" />
              <span class="kind-text">
                <span class="kind-label">{k.label}</span>
                <span class="kind-hint">{k.hint}</span>
              </span>
            </button>
          )}
        </For>
      </div>
      <Show when={mixed()}>
        <div class="kind-look" role="radiogroup" aria-label="Give each other">
          <span class="kind-look-label">Give each other</span>
          <For each={[["couple", "Hearts"], ["friends", "Stars"]] as const}>
            {([l, label]) => (
              <button
                type="button"
                role="radio"
                class="chip-option"
                aria-checked={lookFor(props.value) === l ? "true" : "false"}
                onClick={() => pickLook(l)}
              >
                {label}
              </button>
            )}
          </For>
        </div>
      </Show>
      <p class="kind-note">{props.note ?? "Pick any mix. You can change it later in Settings."}</p>
    </fieldset>
  );
}
