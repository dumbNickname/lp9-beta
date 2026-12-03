import { APP_NAME } from "~/constants";

// The hug-heart mark (cook/BRAND.md). Same geometry as cook/mark.svg, drawn
// without ids so many marks can share a page: the rose lobe is the mirrored
// right lobe, saffron covers only the right of the seam, the teal lens sits
// on top. Decorative; callers label it.
const LOBE = "M 50 55.75 A 22 22 0 1 1 84.95 39.53 C 83.41 59.87 70.00 77.95 50 90 Z";
const RIGHT = "M 50 20.25 A 22 22 0 0 1 84.95 39.53 C 83.41 59.87 70.00 77.95 50 90 Z";
const LENS =
  "M 50 20.25 A 22 22 0 0 0 45.07 50.75 C 46.58 52.87 53.42 52.87 54.93 50.75 A 22 22 0 0 0 50 20.25 Z";

export default function Mark(props: { class?: string }) {
  return (
    <svg class={["mark", props.class]} viewBox="0 0 100 100" aria-hidden="true">
      <path class="mark-rose" d={LOBE} transform="translate(100 0) scale(-1 1)" />
      <path class="mark-saffron" d={RIGHT} />
      <path class="mark-lens" d={LENS} />
    </svg>
  );
}

// "endeary" lowercase; a build suffix ("beta") is shown small after it.
export function Wordmark() {
  const [name = APP_NAME, ...rest] = APP_NAME.split(" ");
  return (
    <span class="wordmark">
      {name.toLowerCase()}
      {rest.length > 0 && <span class="wordmark-tag"> {rest.join(" ")}</span>}
    </span>
  );
}
