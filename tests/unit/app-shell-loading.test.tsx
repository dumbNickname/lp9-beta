import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// PRD-58: one loader across the first-load gates; the "This device" footer
// stays hidden while it shows.

let sessionLoadingValue = false;
let userValue: unknown = { id: "u1" };
let profileValue: unknown = { display_name: "Alice" };
let profileLoadingValue = false;
let relationshipLoadingValue = false;

vi.mock("~/lib/supabase", () => ({ getSupabase: vi.fn() }));
vi.mock("~/lib/session", () => ({
  isAnonymous: () => true,
  authNotice: () => null,
  setAuthNotice: () => {},
  loading: () => sessionLoadingValue,
  user: () => userValue,
}));
vi.mock("~/lib/stores/profile", () => ({
  profile: () => profileValue,
  profileLoading: () => profileLoadingValue,
  refreshProfile: vi.fn(),
  useProfileFocusRefresh: vi.fn(),
}));
vi.mock("~/lib/stores/relationship", () => ({
  relationship: () => null,
  relationshipLoading: () => relationshipLoadingValue,
  refreshRelationship: vi.fn(),
  useRelationshipFocusRefresh: vi.fn(),
  addingPartner: () => false,
  setAddingPartner: vi.fn(),
  relationships: () => [],
  justPaired: () => null,
  setJustPaired: vi.fn(),
}));
vi.mock("~/components/Onboarding", () => ({ default: () => <p>onboarding-stub</p> }));
vi.mock("~/components/PairFlow", () => ({ default: () => <p>pairflow-stub</p> }));
vi.mock("~/components/Dashboard", () => ({ default: () => <p>dashboard-stub</p> }));
vi.mock("~/components/DeviceSettings", () => ({ default: () => <p>device-stub</p> }));

beforeEach(() => {
  sessionLoadingValue = false;
  userValue = { id: "u1" };
  profileValue = { display_name: "Alice" };
  profileLoadingValue = false;
  relationshipLoadingValue = false;
});

afterEach(() => cleanup());

const renderShell = async () => {
  const AppShell = (await import("~/routes/app")).default;
  const r = render(() => <AppShell />);
  await new Promise((done) => setTimeout(done, 0));
  return r;
};

describe("app shell loading (PRD-58)", () => {
  it.each([
    ["session", () => (sessionLoadingValue = true)],
    ["profile", () => (profileLoadingValue = true)],
    ["relationship", () => (relationshipLoadingValue = true)],
  ])("%s gate: one loader, no footer, no old text", async (_name, setup) => {
    setup();
    await renderShell();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(document.querySelectorAll(".app-loading")).toHaveLength(1);
    expect(screen.queryByText("Loading...")).toBeNull();
    expect(screen.queryByText("This device")).toBeNull();
    expect(screen.queryByText("pairflow-stub")).toBeNull();
  });

  it("onboarding shows with the footer and no loader", async () => {
    profileValue = { display_name: null };
    relationshipLoadingValue = true;
    await renderShell();
    expect(await screen.findByText("onboarding-stub")).toBeInTheDocument();
    expect(document.querySelector(".app-loading")).toBeNull();
    expect(screen.getByText("This device")).toBeInTheDocument();
  });

  it("pairing shows with the footer and no loader", async () => {
    await renderShell();
    expect(await screen.findByText("pairflow-stub")).toBeInTheDocument();
    expect(document.querySelector(".app-loading")).toBeNull();
    expect(screen.getByText("This device")).toBeInTheDocument();
  });
});
