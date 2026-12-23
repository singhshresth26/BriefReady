import { randomUUID } from "node:crypto";
import type { Database, ProjectRecord } from "../core/database";
import { HttpError } from "../core/http";
import type { ProjectInfo, Analysis, ProjectStats, ProjectFilter } from "../../lib/projects";
import { sourceHash } from "../core/hash";
import { metrics, statusMatch } from "./metrics";

type Contents = ProjectInfo & ProjectStats & { message: string; review: Analysis | null };
type Changes = Partial<
  Contents &
    Pick<ProjectRecord, "archived" | "notification" | "history" | "share" | "proposal" | "approvalLink">
>;
export function projectNotice(kind: NonNullable<ProjectRecord["notification"]>["kind"]) {
  return { id: randomUUID(), date: new Date(), read: false, kind };
}
function requestNotice(data: Contents) {
  return projectNotice(!data.review ? "draft" : data.review.mode === "Partial" ? "partial" : "review");
}
function publicProject(record: ProjectRecord) {
  const { _id, ownerId, notification, share, approvalLink, taskExports, ...rest } = record;
  const check = rest.review?.aiCheck;
  if (check) check.stale = check.sourceHash !== sourceHash(rest.message + (rest.review?.thread ?? ""));
  return {
    id: _id,
    ...rest,
    shareUntil: share?.expires.toISOString(),
    sharedAt: share?.createdAt?.toISOString(),
    approvalUntil: approvalLink?.approved ? undefined : approvalLink?.expires.toISOString(),
  };
}
const missing = () => new HttpError(404, "This project could not be found.");
const stale = () =>
  new HttpError(409, "A newer version was saved in another tab. Reload before making further changes.");

export function projectsFor(db: Database, ownerId: string) {
  const collection = db.projects;
  async function read(_id: string, version?: number) {
    const record = await collection.findOne({ _id, ownerId });
    if (!record) throw missing();
    if (version !== undefined && record.version !== version) throw stale();
    return publicProject(record);
  }
  async function failed(id: string): Promise<never> {
    await read(id);
    throw stale();
  }
  return {
    read,
    async list(
      query: string,
      archived: boolean,
      page: number,
      status: ProjectFilter = "All",
      summary = false,
    ) {
      const size = 12;
      const term = { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
      const base = {
        ownerId,
        archived,
        ...(query ? { $or: [{ title: term }, { client: term }] } : {}),
      };
      const match = { ...base, ...statusMatch(status) };
      const [total, overview] = await Promise.all([
        collection.countDocuments(match),
        summary ? metrics(db, match) : undefined,
      ]);
      const pages = Math.max(1, Math.ceil(total / size));
      page = Math.min(pages, page);
      const records = await collection
        .find(match, {
          projection: {
            title: 1,
            client: 1,
            state: 1,
            open: 1,
            tasks: 1,
            done: 1,
            archived: 1,
            version: 1,
            createdAt: 1,
            updatedAt: 1,
            "share.expires": 1,
            "share.createdAt": 1,
          },
        })
        .sort({ updatedAt: -1, _id: -1 })
        .skip((page - 1) * size)
        .limit(size)
        .toArray();
      return { items: records.map(publicProject), page, pages, total, metrics: overview };
    },
    async create(data: Contents) {
      const now = new Date();
      const record: ProjectRecord = {
        ...data,
        _id: randomUUID(),
        ownerId,
        createdAt: now,
        updatedAt: now,
        version: 1,
        archived: false,
        notification: requestNotice(data),
      };
      await collection.insertOne(record);
      return publicProject(record);
    },
    async update(_id: string, version: number, patch: Changes) {
      const result = await collection.findOneAndUpdate(
        { _id, ownerId, version },
        {
          $set: {
            ...patch,
            ...(patch.archived ? { share: null } : {}),
            ...(patch.archived ||
            patch.title !== undefined ||
            patch.client !== undefined ||
            patch.history
              ? { approvalLink: null }
              : {}),
            updatedAt: new Date(),
          },
          $inc: { version: 1 },
        },
        { returnDocument: "after" },
      );
      return result ? publicProject(result) : failed(_id);
    },
    async remove(_id: string, version: number) {
      const result = await collection.deleteOne({ _id, ownerId, version });
      if (!result.deletedCount) await failed(_id);
    },
  };
}
