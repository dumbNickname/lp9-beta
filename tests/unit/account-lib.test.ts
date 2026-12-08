import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  linkIdentity: vi.fn(),
  signInWithOAuth: vi.fn(),
  updateUser: vi.fn(),
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
};

vi.mock("~/lib/crypto/keystore", () => ({ clearKeys: vi.fn() }));
vi.mock("~/lib/supabase", () => ({ supabase: { auth } }));

const ok = () => Promise.resolve({ data: {}, error: null });
const fail = (code: string) => Promise.resolve({ data: {}, error: { message: "x", code } });

beforeEach(() => {
  localStorage.clear();
  Object.values(auth).forEach((f) => f.mockReset().mockImplementation(ok));
});

describe("authFailure", () => {
  it("maps Supabase error codes, plain objects included", async () => {
    const { authFailure } = await import("~/lib/account");
    expect(authFailure({ code: "email_exists" })).toBe("taken");
    expect(authFailure({ code: "identity_already_exists" })).toBe("taken");
    expect(authFailure({ code: "otp_expired" })).toBe("bad_code");
    expect(authFailure({ code: "over_email_send_rate_limit" })).toBe("rate");
    expect(authFailure({ code: "otp_disabled" })).toBe("no_account");
    expect(authFailure({ code: "validation_failed" })).toBe("bad_email");
    expect(authFailure({ code: "nope" })).toBe("failed");
    expect(authFailure(null)).toBe("failed");
    expect(authFailure("boom")).toBe("failed");
  });
});

describe("startGoogle", () => {
  it("links the current user and remembers the intent", async () => {
    const { startGoogle } = await import("~/lib/account");
    expect(await startGoogle("link")).toBeNull();
    expect(auth.linkIdentity).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/app` },
    });
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
    expect(localStorage.getItem("auth_intent")).toBe("link");
  });

  it("signs in to an existing account", async () => {
    const { startGoogle } = await import("~/lib/account");
    await startGoogle("signin");
    expect(auth.signInWithOAuth).toHaveBeenCalledOnce();
    expect(auth.linkIdentity).not.toHaveBeenCalled();
    expect(localStorage.getItem("auth_intent")).toBe("signin");
  });

  it("forgets the intent when the redirect never starts", async () => {
    auth.linkIdentity.mockImplementation(() => fail("manual_linking_disabled"));
    const { startGoogle } = await import("~/lib/account");
    expect(await startGoogle("link")).toBe("failed");
    expect(localStorage.getItem("auth_intent")).toBeNull();
  });
});

describe("email code", () => {
  it("link sets the email on the current user; sign-in never creates users", async () => {
    const { sendEmailCode } = await import("~/lib/account");
    await sendEmailCode("a@example.com", "link");
    expect(auth.updateUser).toHaveBeenCalledWith({ email: "a@example.com" });
    await sendEmailCode("a@example.com", "signin");
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: "a@example.com",
      options: { shouldCreateUser: false },
    });
  });

  it("verifies with the matching OTP type", async () => {
    const { verifyEmailCode } = await import("~/lib/account");
    await verifyEmailCode("a@example.com", "123456", "link");
    expect(auth.verifyOtp).toHaveBeenLastCalledWith({
      email: "a@example.com",
      token: "123456",
      type: "email_change",
    });
    await verifyEmailCode("a@example.com", "123456", "signin");
    expect(auth.verifyOtp).toHaveBeenLastCalledWith({
      email: "a@example.com",
      token: "123456",
      type: "email",
    });
  });

  it("returns the mapped failure", async () => {
    auth.updateUser.mockImplementation(() => fail("email_exists"));
    const { sendEmailCode } = await import("~/lib/account");
    expect(await sendEmailCode("a@example.com", "link")).toBe("taken");
  });
});
