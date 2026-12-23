import { publicShares } from "./projects/sharing";
import { connections } from "./integrations/routes";
import { publicApprovals } from "./projects/approvals";
import express from "express";
import { authRoutes } from "./auth/routes";
import { identify } from "./auth/sessions";
import { projectRoutes } from "./projects/routes";
import { notifications } from "./projects/notifications";
import { scan } from "./reviews/scan";
import { limit } from "../lib/model";
import { z } from "zod";
import { guardRequests, handleError, throttle } from "./core/http";
import { env } from "./core/config";
import type { Database } from "./core/database";

export function api(db: Database) {
  const router = express.Router();
  router.use(guardRequests, express.json({ limit: "1mb", inflate: false }));
  router.get("/health", async (_req, res) => {
    await db.ping();
    res.json({ status: "ok", database: "mongodb" });
  });
  router.get("/session", async (req, res) => {
    const user = await identify(db, req);
    res.json({ user, ai: !!env.GROQ_API_KEY });
  });
  // A preview does not create a project or invoke an external service.
  router.post("/preview", throttle(12, 60_000), (req, res) => {
    const { message } = z
      .strictObject({
        message: z
          .string()
          .max(limit)
          .refine((v) => !!v.trim(), "Enter a client message."),
      })
      .parse(req.body);
    res.json({ findings: scan(message) });
  });
  router.use("/share", publicShares(db));
  router.use("/proposal", publicApprovals(db));
  router.use("/auth", authRoutes(db));
  router.use("/notifications", notifications(db));
  router.use("/connections", connections(db));
  router.use("/projects", projectRoutes(db));
  router.use((_req, res) => {
    res.status(404).json({ error: "We couldn’t find what you requested." });
  });
  router.use(handleError);
  return router;
}
