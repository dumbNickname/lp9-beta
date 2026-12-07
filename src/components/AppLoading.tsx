import Mark from "~/components/Mark";

// First-load screen for /app (PRD-58). Prerendered, so the markup is the
// same on server and client: both the lone beating mark and the dashboard
// skeleton are always rendered, and CSS shows the skeleton only when the
// head script flagged a returning device (html[data-returning]).
export default function AppLoading() {
  return (
    <div class="app-loading">
      <p class="visually-hidden" role="status">
        Loading
      </p>
      <div class="app-loading-solo" aria-hidden="true">
        <span class="app-loading-beat">
          <Mark class="app-loading-mark" />
        </span>
      </div>
      <div class="app-loading-skeleton" aria-hidden="true">
        <div class="app-loading-bar">
          <span class="app-loading-shape app-loading-pair" />
          <span class="app-loading-shape app-loading-wallet" />
          <span class="app-loading-shape app-loading-dot" />
          <span class="app-loading-shape app-loading-dot" />
        </div>
        <div class="app-loading-cols">
          <div class="app-loading-col">
            <span class="app-loading-shape app-loading-card app-loading-card--tall">
              <span class="app-loading-beat app-loading-beat--small">
                <Mark class="app-loading-mark" />
              </span>
            </span>
            <span class="app-loading-shape app-loading-card" />
          </div>
          <div class="app-loading-col">
            <span class="app-loading-shape app-loading-card" />
          </div>
        </div>
      </div>
    </div>
  );
}
