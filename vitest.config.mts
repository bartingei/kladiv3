import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts"],
    // Every file shares one test database, so files run one at a time.
    fileParallelism: false,
    globalSetup: "./tests/global-setup.ts",
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5544/shop_test",
      SITE_URL: "https://shop.test",
      BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
      PAYSTACK_SECRET_KEY: "sk_test_unit",
      MPESA_CALLBACK_SECRET: "callback-secret",
    },
  },
});
