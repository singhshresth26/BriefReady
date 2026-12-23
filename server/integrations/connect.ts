import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { env, origin } from "../core/config";
import { HttpError } from "../core/http";
import { profile, type Connection } from "./providers";
import { type Service, serviceName } from "../../lib/task-exports";

type Pending = { service: Service; project: string; state: string; verifier: string; expires: number };
// Access is short lived and bound to a single authenticated browser session.
// Only completed task references go in MongoDB.
const pending = new Map<string, Pending>();
const connections = new Map<string, Connection>();
setInterval(() => {
  const now = Date.now();
  for (const [key, p] of pending) if (p.expires <= now) pending.delete(key);
  for (const [key, c] of connections) if (c.expires <= now) connections.delete(key);
}, 60000).unref();

export function connection(session: string, service: Service) {
  const key = session + ":" + service;
  const link = connections.get(key);
  if (link && link.expires > Date.now()) return link;
  connections.delete(key);
}
export function disconnect(session: string, service: Service) {
  pending.delete(session + ":" + service);
  connections.delete(session + ":" + service);
}
export function available(service: Service) {
  return (
    !!origin &&
    (service === "github" ? !!env.GITHUB_CLIENT_ID && !!env.GITHUB_CLIENT_SECRET : !!env.TRELLO_APP_KEY)
  );
}
function callback(service: Service) {
  return origin + "/connect/" + service;
}
export function start(session: string, project: string, service: Service) {
  if (!available(service))
    throw new HttpError(
      409,
      "Open a draft in " + serviceName[service] + " to finish creating it there.",
    );
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  pending.set(session + ":" + service, {
    service,
    project,
    state,
    verifier,
    expires: Date.now() + 600000,
  });
  if (service === "github") {
    return (
      "https://github.com/login/oauth/authorize?" +
      new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        redirect_uri: callback(service),
        state,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "S256",
      })
    );
  }
  return (
    "https://trello.com/1/authorize?" +
    new URLSearchParams({
      key: env.TRELLO_APP_KEY,
      name: "BriefReady",
      expiration: "1hour",
      response_type: "token",
      scope: "read,write",
      callback_method: "fragment",
      return_url: callback(service) + "?state=" + state,
    })
  );
}
async function githubToken(code: string, verifier: string) {
  try {
    const response = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(9000),
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        redirect_uri: callback("github"),
        code_verifier: verifier,
        code,
      }),
    });
    if (response.ok)
      return z.object({ access_token: z.string().min(1) }).parse(await response.json()).access_token;
  } catch {
    /* Never include provider payloads in errors. */
  }
  throw new HttpError(502, "Couldn’t connect to GitHub. Start again from your checklist.");
}
export async function finish(session: string, service: Service, state: string, grant: string) {
  const key = session + ":" + service;
  const attempt = pending.get(key);
  if (!attempt || attempt.expires <= Date.now() || attempt.state !== state)
    throw new HttpError(400, "This connection request expired. Start again from your checklist.");
  pending.delete(key);
  if (!grant) return { project: attempt.project, connected: false };
  const token = service === "github" ? await githubToken(grant, attempt.verifier) : grant;
  const username = await profile(service, token);
  connections.set(key, { service, username, token, expires: Date.now() + 55 * 60000 });
  return { project: attempt.project, connected: true };
}
