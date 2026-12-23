import { createHash } from "node:crypto";

export function sourceHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}
