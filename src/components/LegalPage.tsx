import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { APP_NAME } from "~/constants";

type Props = {
  title: string;
  lede: string;
  world: "give" | "mine" | "theirs";
  points: { title: string; body: string }[];
  note: JSX.Element;
};

// Shared layout for the public legal pages (privacy, terms).
export default function LegalPage(props: Props) {
  return (
    <main class={`legal legal--${props.world}`}>
      <header class="legal-head">
        <h1 class="legal-title">
          <span class="visually-hidden">{APP_NAME}: </span>
          {props.title}
        </h1>
        <p class="legal-lede">{props.lede}</p>
      </header>
      <section class="slip legal-slip" aria-labelledby="legal-short">
        <h2 id="legal-short" class="legal-short">
          In short
        </h2>
        <ul class="legal-points">
          <For each={props.points}>
            {(p) => (
              <li>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </li>
            )}
          </For>
        </ul>
      </section>
      <p class="legal-note">{props.note}</p>
    </main>
  );
}
