import { For } from "solid-js";
import HeartIcon from "~/components/HeartIcon";
import { LockIcon } from "~/components/Icons";
import Mark from "~/components/Mark";
import { APP_NAME } from "~/constants";

const BASE = import.meta.env.BASE_URL || "/";

function Hearts(props: { n: number }) {
  return (
    <span class="slip-hearts" aria-hidden="true">
      <For each={Array.from({ length: props.n }, (_, i) => i)}>{() => <HeartIcon filled />}</For>
    </span>
  );
}

const PROMISES = [
  {
    world: "give",
    title: "Your notes stay between you.",
    body: "Notes are encrypted before they leave your device. Only the two of you hold the key. Hearts, dates and wishes are not encrypted, so the app can show them.",
  },
  {
    world: "mine",
    title: "No sign-up to start.",
    body: "Open the app and go. There are no accounts yet, so clearing your browser data loses your pair on this device.",
  },
  {
    world: "theirs",
    title: "No scoreboard.",
    body: "No streaks, no rankings, nothing counted against anyone.",
  },
];

export default function Home() {
  return (
    <main class="home">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-copy">
          <h1 id="hero-title" class="hero-title">
            <span class="visually-hidden">{APP_NAME}: </span>
            Notice the small things. <em>Tell them.</em>
          </h1>
          <p class="hero-lede">
            A tiny app for two. When your person does something lovely, send
            a heart and one line about it. Spend hearts on wishes you both
            said yes to.
          </p>
          <div class="hero-actions">
            <a href={`${BASE}app`} class="button button--big">
              Start together
            </a>
            <a href={`${BASE}#how`} class="hero-more">
              How it works
            </a>
          </div>
          <p class="hero-fine">Free. No sign-up. Works in your browser.</p>
        </div>

        <div class="hero-stage">
          <Mark class="hero-field" />
          <figure class="slip slip--give hero-slip hero-slip--a">
            <figcaption class="slip-who">
              <span class="visually-hidden">Example note. </span>
              From Sam<span class="visually-hidden">, 3 hearts</span> <Hearts n={3} />
            </figcaption>
            <blockquote class="slip-text">You made coffee before my early call. I noticed.</blockquote>
          </figure>
          <figure class="slip slip--theirs hero-slip hero-slip--b" aria-hidden="true">
            <figcaption class="slip-who">
              From Ada <Hearts n={2} />
            </figcaption>
            <blockquote class="slip-text">Thank you for listening last night. It helped.</blockquote>
          </figure>
        </div>
      </section>

      <section id="how" class="how" tabindex="-1" aria-labelledby="how-title">
        <h2 id="how-title" class="how-title">How it works</h2>
        <ol class="lworlds">
          <li class="lworld lworld--give">
            <div class="world-copy">
              <h3>Notice. Say it.</h3>
              <p>Something small and kind happened. Send one to five hearts and a line about what you loved.</p>
            </div>
            <div class="lworld-art" aria-hidden="true">
              <span class="art-hearts">
                <HeartIcon filled />
                <HeartIcon filled />
                <HeartIcon filled />
              </span>
              <span class="slip slip--give art-slip">
                <span class="slip-text">The good mug, already out.</span>
              </span>
            </div>
          </li>
          <li class="lworld lworld--mine">
            <div class="world-copy">
              <h3>Wish out loud.</h3>
              <p>Add treats you would love. Your person says yes or gently passes.</p>
            </div>
            <div class="lworld-art" aria-hidden="true">
              <span class="sticker">
                <span class="sticker-title">Slow breakfast</span>
                <span class="sticker-cost">
                  6 <HeartIcon filled />
                </span>
              </span>
              <span class="sticker sticker--back">
                <span class="sticker-title">A long walk</span>
                <span class="sticker-cost">
                  4 <HeartIcon filled />
                </span>
              </span>
            </div>
          </li>
          <li class="lworld lworld--theirs">
            <div class="world-copy">
              <h3>Make it happen.</h3>
              <p>Spend hearts on one of those wishes. They plan it, you both tick it off.</p>
            </div>
            <div class="lworld-art" aria-hidden="true">
              <span class="sticker sticker--claimed">
                <span class="sticker-title">Slow breakfast</span>
                <span class="sticker-cost">
                  6 <HeartIcon filled />
                </span>
              </span>
              <span class="art-flow">
                <span class="art-chip">Claim</span>
                <span class="art-chip">Yes, Saturday</span>
                <span class="art-chip art-chip--done">Done</span>
              </span>
            </div>
          </li>
        </ol>
      </section>

      <section class="promise" aria-labelledby="promise-title">
        <div class="promise-inner">
          <h2 id="promise-title" class="promise-title">Just the two of you.</h2>
          <div class="slip slip--veiled" aria-hidden="true">
            <span class="slip-who">From Sam</span>
            <span class="veil-bars">
              <span />
              <span />
              <span />
            </span>
            <span class="veil-label">
              <LockIcon /> Hidden until you tap.
            </span>
          </div>
          <ul class="promise-list">
            <For each={PROMISES}>
              {(p) => (
                <li class={`promise-item promise-item--${p.world}`}>
                  <h3>
                    <HeartIcon filled />
                    {p.title}
                  </h3>
                  <p>{p.body}</p>
                </li>
              )}
            </For>
          </ul>
        </div>
      </section>

      <section class="closer" aria-labelledby="closer-title">
        <div class="closer-slip">
          <h2 id="closer-title" class="closer-title">Say the small things.</h2>
          <a href={`${BASE}app`} class="button button--big closer-button">
            Start together
          </a>
        </div>
      </section>
    </main>
  );
}
