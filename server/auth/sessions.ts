import { createHash, randomBytes } from "node:crypto";
import type { Request, Response, RequestHandler } from "express";
import { parseCookie } from "cookie";
import { origin } from "../core/config";
import type { Database } from "../core/database";
import type { Account } from "../../lib/projects";
import { HttpError } from "../core/http";
import { disconnect } from "../integrations/connect";

const name = "br_session";
const lifetime = 7 * 24 * 60 * 60 * 1000;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
function current(req: Request) {
  const token = parseCookie(req.headers.cookie ?? "")[name];
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : undefined;
}
function flags(req: Request) {
  return {
    httpOnly: true,
    secure: req.secure || origin.startsWith("https://"),
    sameSite: "lax" as const,
    path: "/",
  };
}
async function endSession(db: Database, id: string) {
  disconnect(id, "github");
  disconnect(id, "trello");
  await db.sessions.deleteOne({ _id: id });
}
export async function logout(db: Database, req: Request, res: Response) {
  const _id = current(req);
  if (_id) await endSession(db, _id);
  res.clearCookie(name, flags(req));
}
export async function signIn(db: Database, req: Request, res: Response, user: Account) {
  const token = randomBytes(32).toString("hex");
  const previous = current(req);
  if (previous) await endSession(db, previous);
  await db.sessions.insertOne({
    _id: digest(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + lifetime),
  });
  res.cookie(name, token, { ...flags(req), maxAge: lifetime });
}
export async function identify(db: Database, req: Request): Promise<Account | null> {
  const _id = current(req);
  if (!_id) return null;
  const session = await db.sessions.findOne({ _id, expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const u = await db.users.findOne({ _id: session.userId }, { projection: { name: 1, email: 1 } });
  return u ? { id: u._id, name: u.name, email: u.email } : null;
}
export function requireAccount(db: Database): RequestHandler {
  return async (req, res, next) => {
    const account = await identify(db, req);
    if (!account) throw new HttpError(401, "Your session has ended. Sign in again.");
    res.locals.user = account;
    res.locals.sessionId = current(req);
    next();
  };
}
