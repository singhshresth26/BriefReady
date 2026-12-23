import type {
  Account,
  Editor,
  Project,
  ProjectInfo,
  ProjectInput,
  ProjectList,
  ProjectFilter,
  Session,
  Inbox,
  Proposal,
} from "./projects";

import type { Finding } from "./model";
import { editorChanges } from "./projects";
import type { Connections, Service, ExportRecord, Destination } from "./task-exports";

export class RequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function describe(error: unknown) {
  return error instanceof RequestError ? error.message : "Check your connection and try again.";
}

async function requestWithHeaders<T>(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<{ body: T; headers: Headers }> {
  const res = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: data === undefined ? {} : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(24000)]) : AbortSignal.timeout(24000),
  });
  if (res.status === 204) return { body: undefined as T, headers: res.headers };
  const body = await res.json();
  if (!res.ok)
    throw new RequestError(res.status, body.error || "Something went wrong. Please try again.");
  return { body: body as T, headers: res.headers };
}
async function request<T>(...args: Parameters<typeof requestWithHeaders>): Promise<T> {
  return (await requestWithHeaders<T>(...args)).body;
}
export const api = {
  connections: () => request<Connections>("/connections"),
  startConnection: (service: Service, project: string) =>
    request<{ redirect: string }>("/connections/start", "POST", { service, project }),
  finishConnection: (service: Service, state: string, grant: string) =>
    request<{ project: string; connected: boolean }>("/connections/finish", "POST", {
      service,
      state,
      grant,
    }),
  disconnect: (service: Service) => request<void>("/connections/" + service, "DELETE", {}),
  destinations: (board?: string) =>
    request<Destination[]>(
      "/connections/trello/destinations" + (board ? "?board=" + encodeURIComponent(board) : ""),
    ),
  taskExports: (id: string) => request<ExportRecord[]>("/connections/exports/" + encodeURIComponent(id)),
  exportTask: (
    id: string,
    version: number,
    service: Service,
    destination: string,
    row: string,
    retry: boolean,
  ) =>
    request<ExportRecord>("/connections/exports/" + encodeURIComponent(id), "POST", {
      version,
      service,
      destination,
      row,
      consent: true,
      retry,
    }),
  decide: (id: string, version: number, row: string, decision: NonNullable<Finding["decision"]>) =>
    request<Project>("/projects/" + id + "/decision", "POST", { version, row, decision }),
  shareProposal: (id: string, version: number) =>
    request<{ token: string; expires: string }>("/projects/" + id + "/approval", "POST", { version }),
  closeProposal: (id: string) => request<void>("/projects/" + id + "/approval", "DELETE", {}),
  viewProposal: (token: string, signal: AbortSignal) =>
    request<import("./proposal").PublicScope>(
      "/proposal/" + encodeURIComponent(token),
      "GET",
      undefined,
      signal,
    ),
  approve: (token: string, signer: string, consent: boolean) =>
    request<import("./proposal").Receipt>("/proposal/" + encodeURIComponent(token), "POST", {
      signer,
      consent,
    }),
  aiCheck: (id: string, version: number, consent: boolean) =>
    request<Project>("/projects/" + encodeURIComponent(id) + "/ai-check", "POST", { version, consent }),
  share: (id: string, version: number) =>
    request<{ token: string; expires: string }>("/projects/" + id + "/share", "POST", { version }),
  closeShare: (id: string) => request<void>("/projects/" + id + "/share", "DELETE", {}),
  shared: async (token: string) => {
    const { body, headers } = await requestWithHeaders<{ questions: string[] }>(
      "/share/" + encodeURIComponent(token),
    );
    return { ...body, locale: headers.get("Content-Language") };
  },
  answer: (token: string, answers: string[]) =>
    request<void>("/share/" + encodeURIComponent(token), "POST", { answers }),
  activity: (id: string) =>
    request<{ id?: string; version: number; kind?: string }>("/projects/" + id + "/activity"),
  followup: (id: string, version: number, text: string) =>
    request<Project>("/projects/" + id + "/replies", "POST", { version, text }),
  proposal: (id: string, version: number, proposal: Proposal) =>
    request<Project>("/projects/" + id + "/proposal", "PUT", { version, proposal }),
  preview: (message: string) => request<{ findings: Finding[] }>("/preview", "POST", { message }),
  notifications: (signal?: AbortSignal) => request<Inbox>("/notifications", "GET", undefined, signal),
  markRead: (data: { id: string } | { through: string }) =>
    request<void>("/notifications", "PATCH", data),
  session: (signal?: AbortSignal) => request<Session>("/session", "GET", undefined, signal),
  authenticate: (data: { email: string; password: string; name?: string }) =>
    request<{ user: Account }>(data.name !== undefined ? "/auth/register" : "/auth/login", "POST", data),
  logout: () => request<void>("/auth/logout", "POST", {}),
  projects: (
    query: string,
    archived: boolean,
    page: number,
    signal: AbortSignal,
    status?: ProjectFilter,
  ) => {
    const params = new URLSearchParams({ query, archived: String(archived), page: String(page) });
    if (status) {
      params.set("status", status);
      params.set("summary", "true");
    }
    return request<ProjectList>("/projects?" + params, "GET", undefined, signal);
  },
  create: (input: ProjectInput) => request<Project>("/projects", "POST", input),
  project: (id: string, signal: AbortSignal) =>
    request<Project>("/projects/" + encodeURIComponent(id), "GET", undefined, signal),
  update: (id: string, version: number, patch: Partial<ProjectInfo> & { archived?: boolean }) =>
    request<Project>("/projects/" + id, "PATCH", { version, ...patch }),
  revise: (id: string, version: number, input: ProjectInput) =>
    request<Project>("/projects/" + id + "/request", "PUT", { version, request: input }),
  saveEditor: (id: string, version: number, editor: Editor) =>
    request<{
      version: number;
      updatedAt: string;
      activityChanged: boolean;
      questionsChanged: boolean;
      shareUntil?: string;
      approvalUntil?: string;
    }>("/projects/" + id + "/editor", "PUT", {
      version,
      ...editorChanges(editor),
    }),
  remove: (id: string, version: number) => request<void>("/projects/" + id, "DELETE", { version }),
};
