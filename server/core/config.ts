import { config } from "dotenv";
import { z } from "zod";
import { resolve } from "node:path";

config({ path: resolve("server/.env"), quiet: true });
const settings = z.object({
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(?:\+srv)?:\/\//)
    .default("mongodb://127.0.0.1:27017/briefready"),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_ORIGIN: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).default(""),
  GROQ_API_KEY: z.string().trim().default(""),
  GITHUB_CLIENT_ID: z.string().trim().default(""),
  GITHUB_CLIENT_SECRET: z.string().trim().default(""),
  TRELLO_APP_KEY: z.string().trim().default(""),
  GROQ_MODEL: z.string().trim().min(1).default("qwen/qwen3.8-27b"),
});
export const env = settings.parse(process.env);
export const origin = env.APP_ORIGIN ? new URL(env.APP_ORIGIN).origin : "";
