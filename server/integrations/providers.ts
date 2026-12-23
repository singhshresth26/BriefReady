import { z } from "zod";
import { env } from "../core/config";
import { HttpError } from "../core/http";
import { repository, serviceName, taskContent, type Service } from "../../lib/task-exports";

export type Connection = { service: Service; token: string; username: string; expires: number };

export class RemoteFailure extends HttpError {
  constructor(
    message: string,
    readonly uncertain = false,
  ) {
    super(502, message);
  }
}
async function call(service: Service, token: string, path: string, data?: Record<string, string>) {
  const github = service === "github";
  const name = serviceName[service];
  const authorization = github
    ? "Bearer " + token
    : 'OAuth oauth_consumer_key="' + env.TRELLO_APP_KEY + '", oauth_token="' + token + '"';
  try {
    const response = await fetch(
      (github ? "https://api.github.com" : "https://api.trello.com/1") + path,
      {
        method: data ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: authorization,
          Accept: github ? "application/vnd.github+json" : "application/json",
          "User-Agent": "BriefReady",
          ...(data ? { "Content-Type": "application/json" } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      },
    );
    if (!response.ok) {
      if (response.status === 401) throw new HttpError(401, "Reconnect " + name + " and try again.");
      if ([403, 404, 410].includes(response.status))
        throw new RemoteFailure(
          "Check your access to this " + (github ? "repository and its issues." : "board and list."),
        );
      if (response.status === 429) throw new RemoteFailure(name + " is busy. Try again later.");
      throw new RemoteFailure(name + " could not complete this request.", response.status >= 500);
    }
    return (await response.json()) as unknown;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new RemoteFailure("Could not confirm the result with " + name + ".", true);
  }
}
export async function profile(service: Service, token: string) {
  const body = await call(
    service,
    token,
    service === "github" ? "/user" : "/members/me?fields=username",
  );
  const username =
    service === "github"
      ? z.object({ login: z.string().min(1) }).parse(body).login
      : z.object({ username: z.string().min(1) }).parse(body).username;
  return username;
}
export const trelloId = z.string().regex(/^[a-f\d]{24}$/i);
const choices = z.array(z.object({ id: trelloId, name: z.string() }));
export async function destinations(connection: Connection, board?: string) {
  const path = board
    ? "/boards/" + trelloId.parse(board) + "/lists?filter=open&fields=name"
    : "/members/me/boards?filter=open&fields=name";
  return choices.parse(await call("trello", connection.token, path));
}
export async function publish(connection: Connection, target: string, text: string) {
  const { service, token } = connection;
  const { title, body } = taskContent(text);
  if (service === "github") {
    const repo = repository(target);
    if (!repo) throw new HttpError(400, "Enter a repository name or GitHub link.");
    const result = await call(service, token, "/repos/" + repo + "/issues", { title, body });
    const issue = z.object({ number: z.int().positive() }).safeParse(result);
    if (issue.success) return "https://github.com/" + repo + "/issues/" + issue.data.number;
  } else {
    const result = await call(service, token, "/cards", {
      idList: trelloId.parse(target),
      name: title,
      desc: body,
    });
    const card = z.object({ shortLink: z.string().regex(/^[a-z0-9]+$/i) }).safeParse(result);
    if (card.success) return "https://trello.com/c/" + card.data.shortLink;
  }
  throw new RemoteFailure(
    "Could not confirm creation. Check the destination before trying again.",
    true,
  );
}
