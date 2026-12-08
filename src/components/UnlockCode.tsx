import { For } from "solid-js";
import { CODE_ICONS } from "~/lib/codeIcons";

const icon = (i: number) => CODE_ICONS[i] ?? (["?", ""] as const);

// The 4-icon code both screens show (PRD-61). Names sit under the icons
// so the code also reads out loud.
export default function UnlockCode(props: { code: number[] }) {
  return (
    <ol class="unlock-code" aria-label={`Code: ${props.code.map((i) => icon(i)[0]).join(", ")}`}>
      <For each={props.code}>
        {(i) => (
          <li>
            <svg class="line-icon unlock-code-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d={icon(i)[1]} />
            </svg>
            <span aria-hidden="true">{icon(i)[0]}</span>
          </li>
        )}
      </For>
    </ol>
  );
}
