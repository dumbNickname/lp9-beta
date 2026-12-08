import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ME = "11111111-2222-3333-4444-555555555555";

const m = vi.hoisted(() => ({
  status: "locked" as string,
  missing: 1,
  ask: vi.fn<(rel: string | null) => Promise<void>>(),
  approve: vi.fn<(r: unknown) => Promise<void>>(),
  deny: vi.fn<(r: unknown) => Promise<void>>(),
  start: vi.fn<(r: unknown) => Promise<void>>(),
}));

vi.mock("~/lib/session", () => ({ user: () => ({ id: "11111111-2222-3333-4444-555555555555" }) }));
vi.mock("~/lib/stores/vault", () => ({ vaultStatus: () => m.status, missingKeys: () => m.missing }));
vi.mock("~/lib/stores/keyRequests", async () => {
  const { createSignal } = await import("solid-js");
  const [mine, setMine] = createSignal<unknown>(null);
  const [help, setHelp] = createSignal<{ id: string; requester: string }[]>([]);
  return {
    myRequest: mine,
    helpRequests: help,
    askForKeys: async (rel: string | null) => {
      await m.ask(rel);
      setMine({ id: "r1", relId: rel, code: null, state: "waiting" });
    },
    cancelMyRequest: async () => setMine(null),
    checkMyRequest: async () => undefined,
    friendlyAskError: () => "Couldn't send the request. Please try again.",
    friendlyHelpError: (e: { message?: string }) =>
      e?.message === "several requests" ? "Several devices are asking. Deny the ones you don't recognise." : "Something went wrong.",
    SEVERAL_TEXT: "Several devices are asking. Deny the ones you don't recognise.",
    startCheck: (r: unknown) => m.start(r),
    refreshHelpRequests: async () => undefined,
    severalFrom: (r: { requester: string }, all = help()) => all.filter((x) => x.requester === r.requester).length > 1,
    __help: help,
    approveRequest: (r: unknown) => m.approve(r),
    denyRequest: (r: unknown) => m.deny(r),
    __setMine: setMine,
    __setHelp: setHelp,
  };
});

type Hooks = { __setMine: (v: unknown) => void; __setHelp: (v: unknown[]) => void };
const hooks = async () => (await import("~/lib/stores/keyRequests")) as unknown as Hooks;

const req = (over: Record<string, unknown> = {}) => ({
  id: "q1",
  requester: "99999999-2222-3333-4444-555555555555",
  relationshipId: "rel1",
  deviceLabel: "Safari on iPhone",
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  status: "open",
  phase: "new",
  code: null,
  ...over,
});

beforeEach(async () => {
  m.status = "locked";
  m.missing = 1;
  m.ask.mockResolvedValue(undefined);
  m.approve.mockResolvedValue(undefined);
  m.deny.mockResolvedValue(undefined);
  m.start.mockResolvedValue(undefined);
  const h = await hooks();
  h.__setMine(null);
  h.__setHelp([]);
});
afterEach(() => vi.clearAllMocks());

async function unlock(pairLocked = true) {
  const C = (await import("~/components/UnlockRequest")).default;
  return render(() => <C relationshipId="rel1" partnerName="Ala" pairLocked={pairLocked} />);
}
async function approve() {
  const C = (await import("~/components/ApproveRequest")).default;
  return render(() => <C relationshipId="rel1" partnerName="Ala" />);
}

describe("UnlockRequest (PRD-61)", () => {
  it("hidden when nothing is missing or the vault is off", async () => {
    m.missing = 0;
    const { container, unmount } = await unlock();
    expect(container.textContent).toBe("");
    unmount();
    m.missing = 1;
    m.status = "off";
    expect((await unlock()).container.textContent).toBe("");
  });

  it("offers own device and partner; asking waits, then shows the 4-icon code", async () => {
    await unlock();
    fireEvent.click(screen.getByRole("button", { name: "Ask Ala" }));
    await waitFor(() => expect(m.ask).toHaveBeenCalledWith("rel1"));
    await waitFor(() => expect(screen.getByText("Waiting for Ala")).toBeInTheDocument());
    (await hooks()).__setMine({ id: "r1", relId: "rel1", code: [0, 1, 2, 63], state: "comparing" });
    await waitFor(() => expect(screen.getByText("Compare with Ala")).toBeInTheDocument());
    expect(screen.getByLabelText("Code: sun, moon, star, globe")).toBeInTheDocument();
  });

  it("vault not set up: no passkey wording", async () => {
    m.status = "none";
    await unlock();
    expect(screen.getByText("Unlock with another device")).toBeInTheDocument();
  });

  it("partner button only when this pair is locked", async () => {
    await unlock(false);
    expect(screen.getByRole("button", { name: "Ask my other device" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ask Ala" })).toBeNull();
  });

  it("denied state tells nothing was shared", async () => {
    (await hooks()).__setMine({ id: "r1", relId: null, code: [0, 0, 0, 0], state: "denied" });
    await unlock();
    await waitFor(() => expect(screen.getByText("Request denied. Nothing was shared.")).toBeInTheDocument());
  });
});

describe("ApproveRequest (PRD-61)", () => {
  it("new: who asks and device; Show pictures starts the check, no code yet", async () => {
    (await hooks()).__setHelp([req()]);
    await approve();
    await waitFor(() => expect(screen.getByText("Ala's new device asks to unlock notes")).toBeInTheDocument());
    expect(screen.getByText(/Safari on iPhone, just now/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "They match" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show pictures" }));
    await waitFor(() => expect(m.start).toHaveBeenCalledTimes(1));
  });

  it("mine with code: pictures and They match approves", async () => {
    (await hooks()).__setHelp([req({ phase: "mine", code: [0, 1, 2, 3] })]);
    await approve();
    await waitFor(() => expect(screen.getByLabelText("Code: sun, moon, star, cloud")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "They match" }));
    await waitFor(() => expect(m.approve).toHaveBeenCalledTimes(1));
  });

  it("elsewhere and bad: deny only", async () => {
    (await hooks()).__setHelp([req({ phase: "elsewhere" }), req({ id: "q9", requester: "x", phase: "bad" })]);
    await approve();
    await waitFor(() => expect(screen.getByText(/Another screen is checking/)).toBeInTheDocument());
    expect(screen.getByText(/doesn't check out/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show pictures|They match/ })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Deny" })).toHaveLength(2);
  });

  it("own request reads as New device", async () => {
    (await hooks()).__setHelp([req({ requester: ME, relationshipId: null })]);
    await approve();
    await waitFor(() => expect(screen.getByText("New device asks to unlock notes")).toBeInTheDocument());
  });

  it("several requests from one user: approve hidden, deny stays", async () => {
    (await hooks()).__setHelp([req(), req({ id: "q2" })]);
    await approve();
    await waitFor(() => expect(screen.getAllByText(/Several devices are asking/).length).toBeGreaterThan(0));
    expect(screen.queryByRole("button", { name: /Show pictures|They match/ })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Deny" })[0]!);
    await waitFor(() => expect(m.deny).toHaveBeenCalledTimes(1));
  });

  it("server refusal shows the several-requests copy, kept across a refresh", async () => {
    const h = await hooks();
    const one = req();
    m.start.mockImplementation(async () => {
      h.__setHelp([one]);
      throw { message: "several requests" };
    });
    h.__setHelp([one]);
    await approve();
    fireEvent.click(await screen.findByRole("button", { name: "Show pictures" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Several devices are asking"));
  });
});
