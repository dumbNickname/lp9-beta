import { For } from "solid-js";

// Shared navigation. Router 2 has no <A>: plain anchors are intercepted by
// the router, which also keeps `aria-current="page"` (exact) and
// `data-active` (prefix) current. Hrefs carry the Vite base themselves.
// English literals for now (i18n is Phase 7).
const BASE = import.meta.env.BASE_URL || "/";

const LINKS: { href: string; label: string }[] = [
  { href: BASE, label: "Home" },
  { href: `${BASE}app`, label: "App" },
  { href: `${BASE}privacy`, label: "Privacy" },
  { href: `${BASE}terms`, label: "Terms" },
];

export default function SiteNav() {
  return (
    <nav class="site-nav" aria-label="Primary">
      <ul class="site-nav-list">
        <For each={LINKS}>
          {(link) => (
            <li>
              <a href={link.href} class="site-nav-link">
                {link.label}
              </a>
            </li>
          )}
        </For>
      </ul>
    </nav>
  );
}
