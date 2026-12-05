import { For } from "solid-js";
import { look, unit } from "~/lib/look";

interface Props {
  filled?: boolean;
  class?: string;
}

const HEART =
  "M12 20.3c-.3 0-.6-.1-.8-.3C7.1 16.6 3.5 13.5 3.5 9.4 3.5 6.9 5.4 5 7.8 5c1.6 0 3.1.8 4.2 2.2C13.1 5.8 14.6 5 16.2 5c2.4 0 4.3 1.9 4.3 4.4 0 4.1-3.6 7.2-7.7 10.6-.2.2-.5.3-.8.3z";
// Soft five-point star for friend pairs (same box and weight).
const STAR =
  "M12 3.6c.4 0 .8.2 1 .6l2.1 4.3 4.7.7c.9.1 1.3 1.2.6 1.9l-3.4 3.3.8 4.7c.2.9-.8 1.6-1.6 1.2L12 18.1l-4.2 2.2c-.8.4-1.8-.3-1.6-1.2l.8-4.7-3.4-3.3c-.7-.7-.3-1.8.6-1.9l4.7-.7 2.1-4.3c.2-.4.6-.6 1-.6z";

// Hand-drawn-leaning heart (or star for friends, by look); filled vs outline. Decorative (aria-hidden):
// callers provide the accessible label.
export default function HeartIcon(props: Props) {
  return (
    <svg
      class={["heart-icon", { "heart-icon--filled": !!props.filled }, props.class]}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={look() === "friends" ? STAR : HEART} />
    </svg>
  );
}

export function HeartRow(props: { amount: number; class?: string }) {
  return (
    <span
      class={["heart-row", props.class]}
      role="img"
      aria-label={`${props.amount} ${unit(props.amount)}`}
    >
      <For each={Array.from({ length: props.amount }, (_, i) => i)}>
        {() => <HeartIcon filled />}
      </For>
    </span>
  );
}
