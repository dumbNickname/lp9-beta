import { lazy } from "solid-js";
import { createRouter } from "@solidjs/router";

// Router base = Vite BASE_URL without the trailing slash ("" at "/").
const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
const AppRoute = lazy(() => import("~/routes/app"));

// Public pages; every other path is the app (see App.tsx header rule).
export const PUBLIC_PATHS = ["/", "/privacy", "/terms"];

export const Router = createRouter({
  base,
  routes: [
    { path: "/", component: lazy(() => import("~/routes/index")) },
    { path: "/privacy", component: lazy(() => import("~/routes/privacy")) },
    { path: "/terms", component: lazy(() => import("~/routes/terms")) },
    { path: "/app/*", component: AppRoute },
    // 404.html is the prerendered /app shell, so unknown paths render the
    // same component (and no site header) for hydration to match.
    { path: "*404", component: AppRoute },
  ],
});
