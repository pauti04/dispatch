import { vi } from "vitest";

// Every name resolves to a public address, except the ones a test uses to stand for a private network.
vi.mock("node:dns/promises", () => ({
  lookup: async (host) => [{ address: host.endsWith(".internal") ? "169.254.169.254" : "93.184.216.34", family: 4 }],
}));

// Runs before every test file. dotenv never overrides a variable that is already set, so this
// keeps a developer's real .env (keys, database) out of the tests.
Object.assign(process.env, {
  NODE_ENV: "test",
  OPENAI_API_KEY: "sk-test",
  OPENAI_BASE_URL: "http://127.0.0.1:9/v1",
  RESEND_API_KEY: "re_test",
  RESEND_BASE_URL: "http://127.0.0.1:9",
  DATABASE_URL: "",
  APP_URL: "https://dispatch.test",
  FROM_EMAIL: "Dispatch <test@dispatch.test>",
  JWT_SECRET: "test-jwt-secret",
  CRON_SECRET: "test-cron-secret",
  BRIEF_PREFILTER_TOPN: "10",
  ADMIN_EMAILS: "admin@example.com",
  SENTRY_DSN: "",
  POSTHOG_API_KEY: "",
  COST_ALERT_WEBHOOK_URL: "",
  SLACK_CLIENT_ID: "",
  MAIL_DIR: "",
  OPENAI_MAX_RPM: "",
});
