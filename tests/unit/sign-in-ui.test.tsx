import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  startGoogle: vi.fn<(i: string) => Promise<string | null>>(() => Promise.resolve(null)),
  sendEmailCode: vi.fn<(e: string, i: string) => Promise<string | null>>(() => Promise.resolve(null)),
  verifyEmailCode: vi.fn<(e: string, t: string, i: string) => Promise<string | null>>(() =>
    Promise.resolve(null),
  ),
  confirmSheet: vi.fn(() => Promise.resolve(true)),
  anonymous: true,
  rels: [] as { id: string }[],
  pending: null as string | null,
  user: null as unknown,
}));

vi.mock("~/lib/account", () => ({
  CODE_LENGTH: 6,
  startGoogle: (i: string) => m.startGoogle(i),
  sendEmailCode: (e: string, i: string) => m.sendEmailCode(e, i),
  verifyEmailCode: (e: string, t: string, i: string) => m.verifyEmailCode(e, t, i),
}));
vi.mock("~/components/ConfirmSheet", () => ({ confirmSheet: () => m.confirmSheet() }));
vi.mock("~/lib/session", async () => {
  const { createSignal } = await import("solid-js");
  const [authNotice, setAuthNotice] = createSignal<{ kind: string } | null>(null);
  return {
    isAnonymous: () => m.anonymous,
    user: () => m.user,
    authNotice,
    setAuthNotice,
  };
});
vi.mock("~/lib/stores/profile", () => ({
  saveProfile: vi.fn(() => Promise.resolve()),
  refreshProfile: vi.fn(() => Promise.resolve()),
}));
vi.mock("~/lib/stores/relationship", () => ({ relationships: () => m.rels }));
vi.mock("~/lib/pairing/pendingJoin", () => ({ pendingJoin: () => m.pending }));

const reload = vi.fn();

beforeEach(() => {
  m.anonymous = true;
  m.rels = [];
  m.pending = null;
  m.user = null;
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...window.location, reload },
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

async function panel(intent: "link" | "signin") {
  const SignInPanel = (await import("~/components/SignInPanel")).default;
  return render(() => <SignInPanel intent={intent} />);
}

async function toCode(email = "a@example.com") {
  fireEvent.click(screen.getByRole("button", { name: "Use email" }));
  fireEvent.input(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Send code" }));
  await screen.findByLabelText("Code");
}

describe("SignInPanel", () => {
  it("link: Google links the current user without a switch warning", async () => {
    m.rels = [{ id: "r1" }];
    await panel("link");
    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));
    await waitFor(() => expect(m.startGoogle).toHaveBeenCalledWith("link"));
    expect(m.confirmSheet).not.toHaveBeenCalled();
  });

  it("sign-in: warns before leaving an anonymous pair; cancel stops", async () => {
    m.rels = [{ id: "r1" }];
    m.confirmSheet.mockImplementationOnce(() => Promise.resolve(false));
    await panel("signin");
    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));
    await waitFor(() => expect(m.confirmSheet).toHaveBeenCalledOnce());
    expect(m.startGoogle).not.toHaveBeenCalled();
  });

  it("sign-in without a pair switches silently", async () => {
    await panel("signin");
    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));
    await waitFor(() => expect(m.startGoogle).toHaveBeenCalledWith("signin"));
    expect(m.confirmSheet).not.toHaveBeenCalled();
  });

  it("email link flow: code verifies as email_change intent, no reload", async () => {
    await panel("link");
    await toCode();
    expect(m.sendEmailCode).toHaveBeenCalledWith("a@example.com", "link");
    fireEvent.input(screen.getByLabelText("Code"), { target: { value: "123 456" } });
    fireEvent.click(screen.getByRole("button", { name: "Save account" }));
    await waitFor(() => expect(m.verifyEmailCode).toHaveBeenCalledWith("a@example.com", "123456", "link"));
    expect(reload).not.toHaveBeenCalled();
  });

  it("email sign-in verifies as sign-in; the session listener reloads, not the panel", async () => {
    await panel("signin");
    await toCode();
    fireEvent.input(screen.getByLabelText("Code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(m.verifyEmailCode).toHaveBeenCalledWith("a@example.com", "123456", "signin"));
    expect(reload).not.toHaveBeenCalled();
  });

  it("short code is rejected locally", async () => {
    await panel("signin");
    await toCode();
    fireEvent.input(screen.getByLabelText("Code"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/that code didn't work/i)).toBeInTheDocument();
    expect(m.verifyEmailCode).not.toHaveBeenCalled();
  });

  it("taken email offers that account and sends a sign-in code", async () => {
    m.sendEmailCode.mockImplementationOnce(() => Promise.resolve("taken"));
    await panel("link");
    fireEvent.click(screen.getByRole("button", { name: "Use email" }));
    fireEvent.input(screen.getByLabelText("Email"), { target: { value: "a@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    fireEvent.click(await screen.findByRole("button", { name: /sign in to it instead/i }));
    await waitFor(() => expect(m.sendEmailCode).toHaveBeenLastCalledWith("a@example.com", "signin"));
    expect(await screen.findByLabelText("Code")).toBeInTheDocument();
  });

  it("resend waits 60 s", async () => {
    await panel("signin");
    await toCode();
    expect(screen.getByRole("button", { name: /resend in 60 s/i })).toBeDisabled();
  });
});

describe("AccountCard", () => {
  it("hides sign-in while an invite key is held (D-59.4)", async () => {
    m.pending = "payload";
    const AccountCard = (await import("~/components/AccountCard")).default;
    render(() => <AccountCard />);
    expect(screen.queryByRole("button", { name: /continue with google/i })).toBeNull();
    expect(screen.getByText(/finish joining first/i)).toBeInTheDocument();
  });

  it("signed in: shows provider and email, no sign-in buttons", async () => {
    m.anonymous = false;
    m.user = { email: "a@example.com", identities: [{ provider: "google" }] };
    const AccountCard = (await import("~/components/AccountCard")).default;
    render(() => <AccountCard />);
    expect(screen.getByText(/signed in with google/i)).toBeInTheDocument();
    expect(screen.getByText("a@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /continue with google/i })).toBeNull();
  });
});

describe("Onboarding sign-in entry", () => {
  it("opens the sign-in panel for an existing account", async () => {
    const Onboarding = (await import("~/components/Onboarding")).default;
    render(() => <Onboarding />);
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));
    fireEvent.click(await screen.findByRole("button", { name: /continue with google/i }));
    await waitFor(() => expect(m.startGoogle).toHaveBeenCalledWith("signin"));
  });

  it("is hidden while an invite key is held, and when already signed in", async () => {
    const Onboarding = (await import("~/components/Onboarding")).default;
    m.pending = "payload";
    const first = render(() => <Onboarding />);
    expect(screen.queryByRole("button", { name: "I already have an account" })).toBeNull();
    first.unmount();
    m.pending = null;
    m.anonymous = false;
    render(() => <Onboarding />);
    expect(screen.queryByRole("button", { name: "I already have an account" })).toBeNull();
  });
});

describe("AuthNoticeBar", () => {
  it("dismisses with OK", async () => {
    const { setAuthNotice } = await import("~/lib/session");
    const AuthNoticeBar = (await import("~/components/AuthNoticeBar")).default;
    render(() => <AuthNoticeBar />);
    setAuthNotice({ kind: "linked" });
    expect(await screen.findByText(/account saved/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.queryByText(/account saved/i)).toBeNull());
  });

  it("taken: warns about the anonymous pair, then signs in with Google", async () => {
    m.rels = [{ id: "r1" }];
    const { setAuthNotice } = await import("~/lib/session");
    const AuthNoticeBar = (await import("~/components/AuthNoticeBar")).default;
    render(() => <AuthNoticeBar />);
    setAuthNotice({ kind: "taken" });
    fireEvent.click(await screen.findByRole("button", { name: /sign in to it instead/i }));
    await waitFor(() => expect(m.startGoogle).toHaveBeenCalledWith("signin"));
    expect(m.confirmSheet).toHaveBeenCalledOnce();
  });

  it("shows the specific reason when the switch fails", async () => {
    m.startGoogle.mockImplementationOnce(() => Promise.resolve("rate"));
    const { setAuthNotice } = await import("~/lib/session");
    const AuthNoticeBar = (await import("~/components/AuthNoticeBar")).default;
    render(() => <AuthNoticeBar />);
    setAuthNotice({ kind: "taken" });
    fireEvent.click(await screen.findByRole("button", { name: /sign in to it instead/i }));
    expect(await screen.findByText(/too many tries/i)).toBeInTheDocument();
  });
});
