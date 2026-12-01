import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    env: {
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      JWT_SECRET: "test-secret-test-secret-test-secret-123",
      PI_API_KEY: "test-key",
      CLIENT_ORIGIN: "http://localhost",
      PI_MAX_PAYMENT: "10",
    },
  },
});
