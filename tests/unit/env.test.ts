import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A live site with nothing connected must run, sell nothing and never print emails to the logs. */
describe("live-site defaults", () => {
  const load = async () => {
    vi.resetModules();
    return import("@/lib/env");
  };
  beforeEach(() => {
    for (const k of ["PAYMENT_PROVIDER", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "EMAIL_PROVIDER", "RESEND_API_KEY", "APP_URL", "AUTH_SECRET"]) vi.stubEnv(k, "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://user:long-random-password@db.example/app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "gurukul.example");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("runs with only a database, with payments and email off", async () => {
    const m = await load();
    expect(m.env().PAYMENT_PROVIDER).toBe("off");
    expect(m.env().APP_URL).toBe("https://gurukul.example");
    expect(m.env().AUTH_SECRET).toContain("long-random-password");
    expect(m.paymentsOpen()).toBe(false);
    expect(m.emailReady()).toBe(false);
  });
  it("uses the address Netlify gives, and never keeps uploads on its disk", async () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.stubEnv("SITE_ID", "site");
    vi.stubEnv("URL", "https://gurukul.netlify.example/");
    const m = await load();
    expect(m.env().APP_URL).toBe("https://gurukul.netlify.example");
    expect((await import("@/lib/site-url")).isServerless()).toBe(true);
  });
  it("turns services on when their keys arrive", async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_x");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "secret");
    vi.stubEnv("RESEND_API_KEY", "key");
    const m = await load();
    expect(m.env().PAYMENT_PROVIDER).toBe("razorpay");
    expect(m.paymentsOpen()).toBe(true);
    expect(m.emailReady()).toBe(true);
  });
  it("still refuses the payment simulator on a live site", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "dev");
    const m = await load();
    expect(() => m.env()).toThrow(/not allowed in production/);
  });
  it("does not log the text of an email it cannot send", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    vi.resetModules();
    const { sendEmail } = await import("@/lib/email");
    expect(await sendEmail({ to: "a@example.com", subject: "Reset", html: "", text: "https://x/reset-password?token=SECRET" })).toBe(false);
    expect(JSON.stringify([...warn.mock.calls, ...info.mock.calls])).not.toContain("SECRET");
  });
});
