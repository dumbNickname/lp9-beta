import { render } from "@solidjs/testing-library";
import { createRouter, memoryHistory } from "@solidjs/router";
import { describe, expect, it, vi } from "vitest";
import SiteNav from "~/components/SiteNav";

function renderNav(path = "/") {
  const Router = createRouter({
    routes: [{ path: "/*", component: () => null }],
    history: memoryHistory(path),
  });
  return render(() => (
    <Router>
      {(props) => (
        <>
          <SiteNav />
          {props.children}
        </>
      )}
    </Router>
  ));
}

describe("SiteNav", () => {
  it("renders links to the four main pages", () => {
    const { getByRole } = renderNav();
    for (const name of ["Home", "App", "Privacy", "Terms"]) {
      expect(getByRole("link", { name })).toBeInTheDocument();
    }
  });

  it("links carry the Vite base", () => {
    const { getByRole } = renderNav();
    expect(getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    expect(getByRole("link", { name: "App" }).getAttribute("href")).toBe("/app");
    expect(getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
  });

  it.each([
    ["/", "Home"],
    ["/privacy", "Privacy"],
    ["/terms", "Terms"],
  ])("on %s only %s has aria-current", (path, name) => {
    const { getByRole } = renderNav(path);
    const current = ["Home", "App", "Privacy", "Terms"].filter(
      (n) => getByRole("link", { name: n }).getAttribute("aria-current") === "page",
    );
    expect(current).toEqual([name]);
  });

  it("marks App active (not current) under /app/*", () => {
    const { getByRole } = renderNav("/app/settings");
    const app = getByRole("link", { name: "App" });
    expect(app.hasAttribute("data-active")).toBe(true);
    expect(app.getAttribute("aria-current")).toBeNull();
    expect(getByRole("link", { name: "Home" }).hasAttribute("data-active")).toBe(false);
  });

  it("supports a sub-path base (BASE_PATH)", async () => {
    vi.resetModules();
    vi.stubEnv("BASE_URL", "/lp9-beta/");
    try {
      const { render: r } = await import("@solidjs/testing-library");
      const router = await import("@solidjs/router");
      const Nav = (await import("~/components/SiteNav")).default;
      const Router = router.createRouter({
        base: "/lp9-beta",
        routes: [{ path: "/*", component: () => null }],
        history: router.memoryHistory("/lp9-beta/privacy"),
      });
      const { getByRole } = r(() => (
        <Router>
          {(props) => (
            <>
              <Nav />
              {props.children}
            </>
          )}
        </Router>
      ));
      const privacy = getByRole("link", { name: "Privacy" });
      expect(privacy.getAttribute("href")).toBe("/lp9-beta/privacy");
      expect(privacy.getAttribute("aria-current")).toBe("page");
      expect(getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/lp9-beta/");
      expect(getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
