import { randomBytes, createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { Database } from "../core/database";
import { HttpError, throttle } from "../core/http";
import { advance } from "./revisions";
import { projectNotice, projectsFor } from "./repository";
import { projectId, version } from "./schemas";
import type { Question } from "../../lib/draft";
import {
  languageCodes,
  resolveLanguage,
  questionText,
  type ReplyLanguage,
} from "../../lib/reply-language";
export function selectedQuestions(list: Question[], language: ReplyLanguage = "English") {
  return list
    .filter((q) => q.selected)
    .map((q) => ({ key: q.key, text: questionText(q, language).trim() }))
    .filter((q) => q.text);
}
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const unavailable = () =>
  new HttpError(410, "This link was used, closed or expired. Ask for a new link.");
const creation = z.strictObject({ version });
export function manageShares(db: Database) {
  const router = Router();
  router.post("/:id/share", throttle(25, 60000), async (req, res) => {
    const ownerId = res.locals.user.id;
    const id = projectId.parse(req.params.id);
    const data = creation.parse(req.body);
    const project = await projectsFor(db, ownerId).read(id, data.version);
    const language = resolveLanguage(project.review?.editor.language, project.message, project.history);
    const questions = selectedQuestions(project.review?.editor.list ?? [], language);
    if (!questions.length || questions.length > 30 || questions.some((q) => q.text.length > 1500))
      throw new HttpError(400, "Select 1 to 30 questions, up to 1,500 characters each.");
    const token = randomBytes(32).toString("base64url");
    const expires = new Date(Date.now() + 7 * 86400000);
    const result = await db.projects.updateOne(
      { _id: id, ownerId, version: data.version, archived: false },
      {
        $set: { share: { digest: digest(token), createdAt: new Date(), expires, questions, language } },
      },
    );
    if (!result.matchedCount)
      throw new HttpError(409, "Open the latest active project to share questions.");
    res.status(201).json({ token, expires });
  });
  router.delete("/:id/share", async (req, res) => {
    const result = await db.projects.updateOne(
      { _id: projectId.parse(req.params.id), ownerId: res.locals.user.id },
      { $set: { share: null } },
    );
    if (!result.matchedCount) throw new HttpError(404, "Project not found.");
    res.status(204).end();
  });
  router.get("/:id/activity", async (req, res) => {
    const project = await db.projects.findOne(
      { _id: projectId.parse(req.params.id), ownerId: res.locals.user.id },
      { projection: { version: 1, "notification.kind": 1, "notification.id": 1 } },
    );
    if (!project) throw new HttpError(404, "Project not found.");
    res.json({
      version: project.version,
      kind: project.notification?.kind,
      id: project.notification?.id,
    });
  });
  return router;
}
export function publicShares(db: Database) {
  const router = Router();
  function access(token: unknown) {
    if (typeof token !== "string") throw unavailable();
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw unavailable();
    return { "share.digest": digest(token), "share.expires": { $gt: new Date() }, archived: false };
  }
  router.get("/:token", throttle(60, 60000), async (req, res) => {
    const project = await db.projects.findOne(access(req.params.token), {
      projection: { "share.questions.text": 1, "share.language": 1 },
    });
    if (!project?.share) throw unavailable();
    res.set("Content-Language", languageCodes[project.share.language ?? "English"]);
    res.json({ questions: project.share.questions.map((q) => q.text) });
  });
  router.post("/:token", throttle(20, 60000), async (req, res) => {
    const { answers } = z
      .strictObject({ answers: z.array(z.string().trim().max(1000)).min(1).max(30) })
      .parse(req.body);
    const project = await db.projects.findOne(access(req.params.token));
    if (!project?.share) throw unavailable();
    if (project.share.questions.length !== answers.length || !answers.some(Boolean))
      throw new HttpError(400, "Enter at least one answer.");
    const responses = project.share.questions
      .map((q, i) => ({ ...q, answer: answers[i] }))
      .filter((r) => r.answer);
    const updated = advance(project, responses);
    const saved = await db.projects.updateOne(
      { ...access(req.params.token), _id: project._id, version: project.version },
      {
        $set: {
          ...updated,
          share: null,
          approvalLink: null,
          notification: projectNotice("answers"),
          updatedAt: new Date(),
        },
        $inc: { version: 1 },
      },
    );
    if (!saved.matchedCount)
      throw new HttpError(409, "The project just changed. Please try sending again.");
    res.status(204).end();
  });
  return router;
}
