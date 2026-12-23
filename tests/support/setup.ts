// Unit tests never touch a database or external service; these values only satisfy env validation.
// Integration tests (tests/integration) run only when TEST_DATABASE_URL points at a disposable database.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://test:test@localhost:5432/unused";
process.env.AUTH_SECRET ??= "test-secret-at-least-16-chars";
process.env.EMAIL_PROVIDER = "console";
process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_123";
process.env.RAZORPAY_KEY_ID = "rzp_test_key";
process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret";
