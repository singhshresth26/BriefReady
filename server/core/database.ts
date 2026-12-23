import { MongoClient } from "mongodb";
import type { ActivityKind, Analysis, ProjectInfo, ProjectStats } from "../../lib/projects";

type UserRecord = {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
};
type SessionRecord = {
  _id: string;
  userId: string;
  expiresAt: Date;
};
export type ProjectRecord = ProjectInfo &
  ProjectStats & {
    _id: string;
    ownerId: string;
    message: string;
    review: Analysis | null;
    share?: {
      digest: string;
      createdAt?: Date;
      expires: Date;
      language?: import("../../lib/reply-language").ReplyLanguage;
      questions: { key: string; text: string }[];
    } | null;
    approvalLink?: {
      digest: string;
      expires: Date;
      scope: import("../../lib/proposal").Scope;
      fingerprint: string;
      approved?: boolean;
    } | null;
    approvals?: import("../../lib/proposal").Receipt[];
    history?: import("../../lib/progress").Revision[];
    proposal?: import("../../lib/projects").Proposal;
    notification?: { id: string; date: Date; read: boolean; kind: ActivityKind };
    version: number;
    taskExports?: import("../../lib/task-exports").ExportRecord[];
    archived: boolean;
    createdAt: Date;
    updatedAt: Date;
  };

export async function connectDatabase(uri: string) {
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 15,
    ignoreUndefined: true,
  });
  const db = client.db();
  const users = db.collection<UserRecord>("users");
  const sessions = db.collection<SessionRecord>("sessions");
  const projects = db.collection<ProjectRecord>("projects");
  try {
    await client.connect();
    await Promise.all([
      users.createIndex({ email: 1 }, { unique: true }),
      sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      sessions.createIndex({ userId: 1 }),
      projects.createIndex({ ownerId: 1, archived: 1, updatedAt: -1, _id: -1 }),
      projects.createIndex({ ownerId: 1, archived: 1, "notification.date": -1 }),
      projects.createIndex({ "share.digest": 1 }, { unique: true, sparse: true }),
      projects.createIndex({ "approvalLink.digest": 1 }, { unique: true, sparse: true }),
    ]);
    return {
      users,
      sessions,
      projects,
      ping: () => db.command({ ping: 1 }),
      close: () => client.close(),
    };
  } catch (error) {
    await client.close();
    throw error;
  }
}
export type Database = Awaited<ReturnType<typeof connectDatabase>>;
