import { useLocation } from "@solidjs/router";
import { Loading, Show, type ParentProps } from "solid-js";
import SessionProvider from "~/components/SessionProvider";
import SiteFooter from "~/components/SiteFooter";
import SiteNav from "~/components/SiteNav";
import ThemeToggle from "~/components/ThemeToggle";
import { PUBLIC_PATHS, Router } from "~/router";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource-variable/mona-sans/wdth-italic.css";
import "~/styles/global.css";
import "~/styles/site.css";

// The marketing header (site nav + theme) is for public pages only; /app
// (and unknown paths, which render the app) has its own AppBar (PRD-49).
const BASE = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");

function usePublicPage() {
  const location = useLocation();
  const inApp = () => {
    const raw = location.pathname;
    const rel = BASE && raw.startsWith(BASE) ? raw.slice(BASE.length) : raw;
    const path = rel.replace(/(.)\/$/, "$1") || "/";
    return !PUBLIC_PATHS.includes(path);
  };
  return () => !inApp();
}

function SiteHeader() {
  const isPublic = usePublicPage();
  return (
    <Show when={isPublic()}>
      <header class="app-header">
        <SiteNav />
        <ThemeToggle />
      </header>
    </Show>
  );
}

function SiteFooterGate() {
  const isPublic = usePublicPage();
  return (
    <Show when={isPublic()}>
      <SiteFooter />
    </Show>
  );
}

function Shell(props: ParentProps) {
  const isPublic = usePublicPage();
  return <SessionProvider active={() => !isPublic()}>{props.children}</SessionProvider>;
}

export default function App() {
  return (
    <Router>
      {(props) => (
        <Shell>
          <SiteHeader />
          <Loading>{props.children}</Loading>
          <SiteFooterGate />
        </Shell>
      )}
    </Router>
  );
}
