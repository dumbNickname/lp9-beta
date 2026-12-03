import Mark, { Wordmark } from "~/components/Mark";

const BASE = import.meta.env.BASE_URL || "/";

export default function SiteFooter() {
  return (
    <footer class="site-footer">
      <p class="site-footer-brand">
        <Mark />
        <Wordmark />
      </p>
      <p class="site-footer-line">Say the small things.</p>
      <ul class="site-footer-links">
        <li>
          <a href={`${BASE}privacy`}>Privacy</a>
        </li>
        <li>
          <a href={`${BASE}terms`}>Terms</a>
        </li>
        <li>Free and open source, AGPL-3.0</li>
      </ul>
    </footer>
  );
}
