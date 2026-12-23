import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3118";
// Only an explicit live run may send the synthetic test message to Groq.
const liveGroq = process.env.BRIEFREADY_TEST_GROQ === "1";
export default defineConfig({
  testDir: "./e2e",
  grep: liveGroq ? /@groq/ : undefined,
  grepInvert: liveGroq ? undefined : /@groq/,
  timeout: 45000,
  workers: 1,
  use: {
    baseURL,
    channel: process.env.CHROME_CHANNEL || "chrome",
    viewport: { width: 1440, height: 900 },
    actionTimeout: 8000,
  },
  webServer: {
    command: "npm start",
    env: {
      PORT: "3118",
      HOST: "127.0.0.1",
      APP_ORIGIN: baseURL,
      MONGODB_URI: "mongodb://127.0.0.1:27017/briefready_e2e",
      ...(liveGroq ? {} : { GROQ_API_KEY: "" }),
    },
    url: baseURL + "/api/health",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
