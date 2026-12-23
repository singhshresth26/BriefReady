import { Router } from "express";
import { z } from "zod";
import { requireAccount } from "../auth/sessions";
import type { Database } from "../core/database";
import { HttpError, throttle } from "../core/http";
import { sourceHash } from "../core/hash";
import { projectsFor } from "../projects/repository";
import { projectId, version } from "../projects/schemas";
import { activeTask, value } from "../../lib/draft";
import { services, repository, type ExportRecord, type Service } from "../../lib/task-exports";
import { connection, start, finish, available, disconnect } from "./connect";
import { destinations, trelloId, publish, RemoteFailure } from "./providers";

const service = z.enum(services);
const launch = z.strictObject({ project: projectId, service });
const callback = z.strictObject({
  service,
  state: z.string().length(43),
  grant: z
    .string()
    .max(512)
    .regex(/^[a-zA-Z0-9._~-]*$/),
});
const send = z.strictObject({
  service,
  version,
  row: z.string().min(1).max(80),
  destination: z.string().min(1).max(200),
  consent: z.literal(true),
  retry: z.boolean().optional(),
});
function linked(session: string, service: Service) {
  const account = connection(session, service);
  if (!account) throw new HttpError(409, "Connect your account first.");
  return account;
}

export function connections(db: Database) {
  const router = Router();
  router.use(requireAccount(db));
  router.get("/", (_req, res) => {
    const account = (s: Service) => ({
      available: available(s),
      username: connection(res.locals.sessionId, s)?.username,
    });
    res.json({ github: account("github"), trello: account("trello") });
  });
  router.post("/start", throttle(15, 60000), async (req, res) => {
    const { project, service } = launch.parse(req.body);
    const p = await projectsFor(db, res.locals.user.id).read(project);
    if (p.archived || !p.review) throw new HttpError(409, "Open an active review to export tasks.");
    res.json({ redirect: start(res.locals.sessionId, project, service) });
  });
  router.post("/finish", throttle(15, 60000), async (req, res) => {
    const { state, grant, service } = callback.parse(req.body);
    res.json(await finish(res.locals.sessionId, service, state, grant));
  });
  router.delete("/:service", (req, res) => {
    disconnect(res.locals.sessionId, service.parse(req.params.service));
    res.status(204).end();
  });
  router.get("/trello/destinations", throttle(45, 60000), async (req, res) => {
    const board = trelloId.optional().parse(req.query.board);
    res.json(await destinations(linked(res.locals.sessionId, "trello"), board));
  });
  router.get("/exports/:id", async (req, res) => {
    const project = await db.projects.findOne(
      { _id: projectId.parse(req.params.id), ownerId: res.locals.user.id },
      { projection: { taskExports: 1, "review.editor.rows": 1 } },
    );
    if (!project) throw new HttpError(404, "Project not found.");
    // Replacing the brief can reuse row IDs. Only link the exact task text sent.
    const rows = new Map(
      project.review?.editor.rows.filter(activeTask).map((row) => [row.id, value(row)]),
    );
    res.json(
      (project.taskExports ?? []).filter(
        (entry) =>
          rows.has(entry.row) &&
          entry.key ===
            sourceHash(
              JSON.stringify([entry.service, entry.destination, entry.row, rows.get(entry.row)]),
            ),
      ),
    );
  });
  router.post("/exports/:id", throttle(40, 60000), async (req, res) => {
    const input = send.parse(req.body);
    const ownerId = res.locals.user.id;
    const _id = projectId.parse(req.params.id);
    const project = await projectsFor(db, ownerId).read(_id, input.version);
    if (project.archived) throw new HttpError(409, "Restore this project to export tasks.");
    const row = project.review?.editor.rows.find((r) => r.id === input.row && activeTask(r));
    if (!row || row.checked)
      throw new HttpError(400, "Choose an unfinished task from your saved checklist.");
    const { service } = input;
    const destination =
      service === "github" ? repository(input.destination) : trelloId.parse(input.destination);
    if (!destination) throw new HttpError(400, "Enter a valid GitHub repository.");
    const account = linked(res.locals.sessionId, service);
    const text = value(row);
    const key = sourceHash(JSON.stringify([service, destination, row.id, text]));
    const item: ExportRecord = {
      service,
      destination,
      row: row.id,
      key,
      createdAt: new Date().toISOString(),
    };
    const match = { _id, ownerId, archived: false, version: input.version };
    // Reserve before calling the remote service. A lost response must not cause automatic duplicates.
    if (input.retry)
      await db.projects.updateOne(match, {
        $pull: {
          taskExports: {
            key,
            url: { $exists: false },
            createdAt: { $lt: new Date(Date.now() - 60000).toISOString() },
          },
        },
      });
    const lock = await db.projects.updateOne(
      { ...match, "taskExports.key": { $ne: key } },
      { $push: { taskExports: item } },
    );
    if (!lock.matchedCount) {
      const saved = await db.projects.findOne(match, { projection: { taskExports: 1 } });
      const previous = saved?.taskExports?.find((e) => e.key === key);
      if (previous?.url) {
        res.json(previous);
        return;
      }
      throw new HttpError(
        409,
        previous
          ? "Check the destination before retrying. This task may already be there."
          : "The project changed. Reload your checklist.",
      );
    }
    let url: string;
    try {
      url = await publish(account, destination, text);
    } catch (e) {
      if (e instanceof HttpError && !(e instanceof RemoteFailure && e.uncertain)) {
        await db.projects.updateOne({ _id, ownerId }, { $pull: { taskExports: { key } } });
        if (e.status === 401) disconnect(res.locals.sessionId, service);
        throw e;
      }
      throw new HttpError(
        502,
        "Creation could not be confirmed. Check the destination before trying again.",
      );
    }
    await db.projects.updateOne(
      { _id, ownerId, "taskExports.key": key },
      { $set: { "taskExports.$.url": url } },
    );
    res.status(201).json({ ...item, url });
  });
  return router;
}
