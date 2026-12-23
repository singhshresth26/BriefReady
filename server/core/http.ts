import type { ErrorRequestHandler, RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { origin } from "./config";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const guardRequests: RequestHandler = (req, res, next) => {
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  if (!["GET", "HEAD"].includes(req.method)) {
    const allowed = origin || req.protocol + "://" + req.get("host");
    if (
      (req.get("origin") && req.get("origin") !== allowed) ||
      req.get("sec-fetch-site") === "cross-site"
    ) {
      throw new HttpError(403, "Open BriefReady in your browser to make changes.");
    }
    if (!req.is("application/json"))
      throw new HttpError(415, "We couldn’t read that request. Refresh the page and try again.");
  }
  next();
};

export const throttle = (limit: number, windowMs: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Please wait and try again." },
  });

export const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) {
    const message = err.issues[0]?.message;
    // Only return messages written for people using the form.
    const error =
      message && /^(Enter |Use |Name |Messages |Confirm |This project )/.test(message)
        ? message
        : "Check the details you entered and try again.";
    return res.status(400).json({ error });
  }
  if (err?.type === "entity.too.large")
    return res
      .status(413)
      .json({ error: "There’s too much text to save. Shorten the message and try again." });
  if (err?.type === "entity.parse.failed")
    return res
      .status(400)
      .json({ error: "We couldn’t read that request. Refresh the page and try again." });
  // Log no bodies, personal data, provider responses or connection strings.
  console.error("API request failed", err instanceof Error ? err.name : "Unexpected error");
  res.status(503).json({ error: "The service is temporarily unavailable. Please try again." });
};
