import { manageShares, selectedQuestions } from "./sharing";
import { scopeFor } from "../../lib/proposal";
import { resolveLanguage } from "../../lib/reply-language";
import { ownerApprovals } from "./approvals";
import { decide } from "./decisions";
import { z } from "zod";
import { advance, revision } from "./revisions";
import { Router, type Response } from "express";
import type { Database } from "../core/database";
import { requireAccount } from "../auth/sessions";
import { HttpError, throttle } from "../core/http";
import { analyze, checkProject, stats } from "../reviews/service";
import type { ProjectInput } from "../../lib/projects";
import { projectsFor, projectNotice } from "./repository";
import { applyEdits } from "./editor";
import {
  aiCheckSchema,
  version as versionSchema,
  editorSchema,
  proposalSchema,
  replySchema,
  listSchema,
  metaSchema,
  projectId,
  removeSchema,
  requestSchema,
  updateSchema,
} from "./schemas";

async function contents(input: ProjectInput) {
  const { title, client, message } = input;
  const review = await analyze(input);
  return { title, client, message, review, ...stats(review) };
}

export function projectRoutes(db: Database) {
  const router = Router();
  const reviewLimit = throttle(15, 60_000);
  const repo = (res: Response) => projectsFor(db, res.locals.user.id);
  router.use(requireAccount(db));
  router.use(manageShares(db));
  router.use(ownerApprovals(db));
  router.post("/:id/decision", async (req, res) => {
    const id = projectId.parse(req.params.id);
    const { version, row, decision } = z
      .strictObject({
        version: versionSchema,
        row: z.string().min(1).max(80),
        decision: z.enum(["accepted", "option", "excluded"]),
      })
      .parse(req.body);
    const projects = repo(res);
    const prior = await projects.read(id, version);
    if (prior.archived) throw new HttpError(409, "Restore the project to make changes.");
    res.json(await projects.update(id, version, decide(prior, row, decision)));
  });

  router.get("/", async (req, res) => {
    const { query, archived, page, status, summary } = listSchema.parse(req.query);
    res.json(await repo(res).list(query, archived === "true", page, status, !!summary));
  });
  router.post("/", reviewLimit, async (req, res) => {
    const data = await contents(requestSchema.parse(req.body));
    res.status(201).json(await repo(res).create(data));
  });
  router.get("/:id", async (req, res) => {
    res.json(await repo(res).read(projectId.parse(req.params.id)));
  });
  router.patch("/:id", async (req, res) => {
    const { version, ...patch } = metaSchema.parse(req.body);
    res.json(await repo(res).update(projectId.parse(req.params.id), version, patch));
  });
  router.put("/:id/request", reviewLimit, async (req, res) => {
    const id = projectId.parse(req.params.id);
    const { version, request } = updateSchema.parse(req.body);
    const projects = repo(res);
    const prior = await projects.read(id, version);
    const data = await contents(request);
    const entry = revision(
      "Replaced request",
      request.message,
      [],
      prior.review?.original || [],
      data.review?.original || [],
    );
    entry.previous = prior.message;
    res.json(
      await projects.update(id, version, {
        ...data,
        history: [...(prior.history || []), entry],
        share: null,
        notification: projectNotice(
          !data.review ? "draft" : data.review.mode === "Partial" ? "partial" : "review",
        ),
      }),
    );
  });
  router.post("/:id/ai-check", throttle(8, 60_000), async (req, res) => {
    const id = projectId.parse(req.params.id);
    const { version } = aiCheckSchema.parse(req.body);
    const projects = repo(res);
    const prior = await projects.read(id, version);
    if (prior.archived) throw new HttpError(409, "Restore this project before running an AI check.");
    const review = await checkProject(prior.message, prior.review);
    res.json(await projects.update(id, version, { review, ...stats(review) }));
  });
  router.post("/:id/replies", throttle(20, 60000), async (req, res) => {
    const id = projectId.parse(req.params.id);
    const { version, text } = replySchema.parse(req.body);
    const prior = await repo(res).read(id, version);
    const data = advance(prior, text);
    res.status(201).json(
      await repo(res).update(id, version, {
        ...data,
        share: null,
        notification: projectNotice("reply"),
      }),
    );
  });
  router.put("/:id/proposal", async (req, res) => {
    const id = projectId.parse(req.params.id);
    const { version, proposal } = proposalSchema.parse(req.body);
    const prior = await repo(res).read(id, version);
    if (!prior.review) throw new HttpError(409, "Review this request before writing a proposal.");
    const changed =
      !prior.proposal ||
      JSON.stringify(scopeFor(prior, prior.proposal)) !== JSON.stringify(scopeFor(prior, proposal));
    res.json(
      await repo(res).update(id, version, { proposal, ...(changed ? { approvalLink: null } : {}) }),
    );
  });
  router.put("/:id/editor", async (req, res) => {
    const id = projectId.parse(req.params.id);
    const input = editorSchema.parse(req.body);
    const projects = repo(res);
    const prior = await projects.read(id, input.version);
    const { review, tasks, done } = prior;
    if (!review) throw new HttpError(409, "Review this request before editing it.");
    const oldScope = prior.proposal && scopeFor(prior, prior.proposal);
    const shared = () =>
      selectedQuestions(
        review.editor.list,
        resolveLanguage(review.editor.language, prior.message, prior.history),
      );
    const previous = shared();
    review.editor = applyEdits(review.original, input);
    const questionsChanged = JSON.stringify(previous) !== JSON.stringify(shared());
    const scopeChanged =
      prior.proposal && JSON.stringify(oldScope) !== JSON.stringify(scopeFor(prior, prior.proposal));
    const counts = stats(review);
    const wasComplete = tasks > 0 && done === tasks;
    const complete = counts.tasks > 0 && counts.done === counts.tasks;
    const changed = complete !== wasComplete;
    const saved = await projects.update(id, input.version, {
      review,
      ...(questionsChanged ? { share: null } : {}),
      ...(scopeChanged ? { approvalLink: null } : {}),
      ...counts,
      ...(changed
        ? {
            notification: projectNotice(
              complete ? "complete" : review.mode === "Partial" ? "partial" : "review",
            ),
          }
        : {}),
    });
    res.json({
      version: saved.version,
      updatedAt: saved.updatedAt,
      activityChanged: changed,
      questionsChanged,
      shareUntil: saved.shareUntil,
      approvalUntil: saved.approvalUntil,
    });
  });
  router.delete("/:id", async (req, res) => {
    const { version } = removeSchema.parse(req.body);
    await repo(res).remove(projectId.parse(req.params.id), version);
    res.status(204).end();
  });
  return router;
}
