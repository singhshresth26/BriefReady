import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { Database } from "../core/database";
import { sourceHash } from "../core/hash";
import { HttpError, throttle } from "../core/http";
import { projectId, version } from "./schemas";
import { projectNotice, projectsFor } from "./repository";
import { scopeFor } from "../../lib/proposal";

const unavailable = () =>
  new HttpError(410, "This proposal link is closed or expired. Ask for an updated link.");
const publish = z.strictObject({ version });
const approval = z.strictObject({ signer: z.string().trim().min(1).max(120), consent: z.literal(true) });

export function ownerApprovals(db: Database) {
  const router = Router();
  router.post("/:id/approval", throttle(20, 60000), async (req, res) => {
    const ownerId = res.locals.user.id;
    const id = projectId.parse(req.params.id);
    const data = publish.parse(req.body);
    const project = await projectsFor(db, ownerId).read(id, data.version);
    if (project.archived || !project.review || !project.proposal)
      throw new HttpError(409, "Save the proposal in an active project first.");
    const scope = scopeFor(project, project.proposal);
    if (
      !scope.work.length ||
      !scope.amount ||
      !scope.timing.trim() ||
      !scope.issued ||
      !scope.validUntil
    )
      throw new HttpError(
        400,
        "Include work, a fee, a timeline and valid proposal dates before sharing.",
      );
    const expiration = Date.parse(scope.validUntil + "T23:59:59.999Z");
    if (!Number.isFinite(expiration) || expiration <= Date.now())
      throw new HttpError(400, "Set a future validity date before sharing.");
    const fingerprint = sourceHash(JSON.stringify(scope));
    if (project.approvals?.some((r) => r.fingerprint === fingerprint))
      throw new HttpError(409, "This version is already approved.");
    const token = randomBytes(32).toString("base64url");
    const expires = new Date(Math.min(expiration, Date.now() + 7 * 86400000));
    const result = await db.projects.updateOne(
      { _id: id, ownerId, version: data.version, archived: false },
      { $set: { approvalLink: { digest: sourceHash(token), scope, fingerprint, expires } } },
    );
    if (!result.matchedCount) throw new HttpError(409, "Reload the latest project before sharing.");
    res.status(201).json({ token, expires });
  });
  router.delete("/:id/approval", async (req, res) => {
    const result = await db.projects.updateOne(
      { _id: projectId.parse(req.params.id), ownerId: res.locals.user.id },
      { $set: { approvalLink: null } },
    );
    if (!result.matchedCount) throw new HttpError(404, "Project not found.");
    res.status(204).end();
  });
  return router;
}

function access(token: unknown) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw unavailable();
  return {
    "approvalLink.digest": sourceHash(token),
    "approvalLink.expires": { $gt: new Date() },
    archived: false,
  };
}
export function publicApprovals(db: Database) {
  const router = Router();
  router.get("/:token", throttle(60, 60000), async (req, res) => {
    const project = await db.projects.findOne(access(req.params.token), {
      projection: { approvalLink: 1, approvals: 1 },
    });
    if (!project?.approvalLink) throw unavailable();
    const { scope, fingerprint, approved } = project.approvalLink;
    const receipt = approved ? project.approvals?.find((r) => r.fingerprint === fingerprint) : undefined;
    res.json({ scope, fingerprint, receipt });
  });
  router.post("/:token", throttle(20, 60000), async (req, res) => {
    const { signer } = approval.parse(req.body);
    const project = await db.projects.findOne(access(req.params.token), {
      projection: { approvalLink: 1, version: 1 },
    });
    if (!project?.approvalLink || project.approvalLink.approved) throw unavailable();
    const { scope, fingerprint } = project.approvalLink;
    const receipt = { scope, fingerprint, signer, signedAt: new Date().toISOString() };
    // A stale page or simultaneous approval must never sign another version.
    const write = await db.projects.updateOne(
      {
        ...access(req.params.token),
        _id: project._id,
        version: project.version,
        "approvalLink.approved": { $ne: true },
        "approvals.fingerprint": { $ne: fingerprint },
      },
      {
        $push: { approvals: receipt },
        $set: {
          "approvalLink.approved": true,
          notification: projectNotice("approved"),
          updatedAt: new Date(),
        },
        $inc: { version: 1 },
      },
    );
    if (!write.matchedCount)
      throw new HttpError(409, "This proposal changed. Reload it before approving.");
    res.status(201).json(receipt);
  });
  return router;
}
