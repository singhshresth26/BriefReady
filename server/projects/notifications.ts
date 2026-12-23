import { Router } from "express";
import { z } from "zod";
import type { Database } from "../core/database";
import { requireAccount } from "../auth/sessions";

const readRequest = z.union([
  z.strictObject({ id: z.uuid() }),
  z.strictObject({ through: z.iso.datetime() }),
]);

// Each project holds its latest useful update. Reads never advance the editor version.
export function notifications(db: Database) {
  const router = Router();
  router.use(requireAccount(db));
  router.get("/", async (_req, res) => {
    const asOf = new Date();
    const match = { ownerId: res.locals.user.id, archived: false, "notification.date": { $lte: asOf } };
    const [records, unread] = await Promise.all([
      db.projects
        .find(match, { projection: { notification: 1, title: 1, open: 1 } })
        .sort({ "notification.date": -1 })
        .limit(20)
        .toArray(),
      db.projects.countDocuments({ ...match, "notification.read": false }),
    ]);
    const items = records.map((r) => ({
      ...r.notification!,
      title: r.title,
      projectId: r._id,
      open: r.open,
    }));
    res.json({ items, unread, asOf });
  });
  router.patch("/", async (req, res) => {
    const action = readRequest.parse(req.body);
    const match =
      "id" in action
        ? { "notification.id": action.id }
        : { "notification.date": { $lte: new Date(action.through) } };
    await db.projects.updateMany(
      { ownerId: res.locals.user.id, archived: false, "notification.read": false, ...match },
      { $set: { "notification.read": true } },
    );
    res.status(204).end();
  });
  return router;
}
