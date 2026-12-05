import { For } from "solid-js";
import type { Archetype } from "~/lib/data/types";
import { KINDS } from "~/lib/kinds";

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
      <p class="kind-note">{props.note ?? "Pick any mix. You can change it later in Settings."}</p>
    </fieldset>
  );
}
