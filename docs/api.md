# BriefReady API

The browser uses same-origin JSON over `/api`. Send `Content-Type: application/json` for every write, including logout and delete. All project and notification endpoints require the session cookie. Requests use a 1 MB JSON body limit. Errors return an `error` string.

| Method | Path                        | Purpose                                                                                                                                                                           |
| ------ | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`               | Ping the database                                                                                                                                                                 |
| GET    | `/api/session`              | Current user or null and the AI availability flag                                                                                                                                 |
| POST   | `/api/preview`              | Check a message up to 10,000 characters and return findings without logging in or saving a project. Limited to 12 per minute.                                                     |
| GET    | `/api/notifications`        | Latest update per active project, sorted newest first. Returns up to 20 items, total unread count and `asOf`.                                                                     |
| PATCH  | `/api/notifications`        | Mark an update read with `{id}` or all active updates through a timestamp with `{through: asOf}`. Returns 204.                                                                    |
| POST   | `/api/auth/register`        | Create an account with name, email and a password of 12 to 128 characters                                                                                                         |
| POST   | `/api/auth/login`           | Sign in with email and password                                                                                                                                                   |
| POST   | `/api/auth/logout`          | Revoke the current session, body `{}`                                                                                                                                             |
| GET    | `/api/projects`             | List 12 projects per page, newest update first. Optional `page`, `archived`, `query`, `status` and `summary=true` parameters. Search matches a literal title or client substring. |
| POST   | `/api/projects`             | Save a draft or run and persist a review                                                                                                                                          |
| GET    | `/api/projects/:id`         | Fetch the source, analysis and editor state                                                                                                                                       |
| PATCH  | `/api/projects/:id`         | Update title, client or archive flag                                                                                                                                              |
| PUT    | `/api/projects/:id/request` | Replace the source and generate a new review using `{version, request}`                                                                                                           |
| PUT    | `/api/projects/:id/editor`  | Save validated edits and return the new version                                                                                                                                   |
| DELETE | `/api/projects/:id`         | Permanently remove the project with `{version}`                                                                                                                                   |

## Follow-ups and proposals

| Method | Path                         | Purpose                                                                                                                                 |
| ------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/projects/:id/share`    | Send `{version}` to share a snapshot of 1–30 selected questions. Returns a token and expiry once.                                       |
| DELETE | `/api/projects/:id/share`    | Close the open link with an empty object.                                                                                               |
| GET    | `/api/share/:token`          | Public question strings only. Unavailable links return 410.                                                                             |
| POST   | `/api/share/:token`          | Send `{answers: string[]}` in question order. Empty strings skip a question. Each answer is limited to 1,000 characters.                |
| POST   | `/api/projects/:id/ai-check` | Send `{version, consent: true}` to check the saved conversation. Returns the updated project with the new version and `review.aiCheck`. |
| POST   | `/api/projects/:id/replies`  | Send `{version, text}` to append a follow-up and receive the updated review and history.                                                |
| GET    | `/api/projects/:id/activity` | Check the current version and latest notification before refreshing the open review.                                                    |
| PUT    | `/api/projects/:id/proposal` | Save `{version, proposal}` with the owner's estimates and payment percentages.                                                          |
| POST   | `/api/projects/:id/decision` | Send `{version, row, decision}` to mark added work as `accepted`, `excluded` or `option`.                                               |
| POST   | `/api/projects/:id/approval` | Send `{version}` to issue or replace a proposal link. Returns its token and expiry once.                                                |
| DELETE | `/api/projects/:id/approval` | Revoke a proposal link with `{}`.                                                                                                       |
| GET    | `/api/proposal/:token`       | Read the shared scope and SHA-256 fingerprint, plus its receipt if approved.                                                            |
| POST   | `/api/proposal/:token`       | Send `{signer, consent: true}` to approve once. Returns the receipt.                                                                    |

Dashboard status filters are `All`, `Conflicts`, `Needs clarification`, `Ready to scope` and `Draft`. A summary gives matching count, proposal totals by currency, ready and conflict counts, historical additions and average readiness. The editor returns `questionsChanged` and expiry dates for any remaining active links. AI checks compare a SHA-256 hash of the full request and conversation against the stored report to flag outdated suggestions.

Proposal links contain a random token. MongoDB stores its digest, expiration, the public preview fields and their fingerprint. The client supplies a name and explicit confirmation. A conditional update checks the link, expiry, project version, archive state and prior approvals before appending the saved snapshot, signer, fingerprint and server timestamp. The approval triggers a workspace toast. No owner edit endpoint modifies stored receipts. Receipt access ends on project deletion.

Each share has a seven-day expiry. The project stores only a token digest and question snapshot. The public submission uses one conditional MongoDB update to check the current version, active link, expiry and archive state, save the review, add the revision, create the notification and close the link. Link creation and revocation do not change the editor version. The public response body contains only the selected questions. The `Content-Language` header identifies the language of the answer form. Older links default to English.

## Checklist connections

All routes below require a signed-in session. `service` is `github` or `trello`. See [configuration](../README.md#checklist-exports).

| Method | Path                                   | Purpose                                                                                                                                                                                       |
| ------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/connections`                     | Get availability and connected username for each service.                                                                                                                                     |
| POST   | `/api/connections/start`               | Send `{project, service}` to obtain an authorization redirect for an active review.                                                                                                           |
| POST   | `/api/connections/finish`              | Send `{service, state, grant}` once within ten minutes. The grant is the GitHub code, Trello fragment token or an empty string on cancellation. Returns the project ID and connection status. |
| DELETE | `/api/connections/:service`            | Forget the current session’s connection.                                                                                                                                                      |
| GET    | `/api/connections/trello/destinations` | List open boards. Supply `?board=<id>` for lists on a board.                                                                                                                                  |
| GET    | `/api/connections/exports/:id`         | Read export references matching current tasks on this project.                                                                                                                                |
| POST   | `/api/connections/exports/:id`         | Send `{service, version, row, destination, consent: true}` for one unfinished task. Use a GitHub repository or a Trello list ID as the destination.                                           |

The server reads task text from the saved checklist. It reserves each task, text and destination combination in MongoDB before sending. A repeat returns the saved result or a conflict for an unresolved request. After checking the destination, an explicit `retry: true` can replace a reservation older than one minute without a confirmed URL. Export references do not change the project version. Access tokens stay in server memory.

## Project input

Send a nonempty `title`, a `client` string that may be empty, the original `message` and a `mode`. A message is limited to 10,000 UTF-16 code units. The supported modes are `draft`, `standard` and `ai`. Drafts may omit text by passing an empty message. AI requests also require `consent: true` and a configured server key.

New documents start at version 1. Each versioned edit or deletion requires the version returned by the last successful read or write. A stale version returns 409. The client retains unsaved edits so the user can copy them before reloading. Other accounts receive 404 for a private project. Expired or invalid sessions return 401.

The editor request includes the current version, tone, format, optional `language` preference (`Auto`, `English`, `Hinglish`, `Hindi`, `Tamil`, `Telugu`, `Marathi` or `Bengali`) and arrays of row and question changes. See `editorChanges` in `lib/projects.ts` and the validation schema in `server/projects/schemas.ts`. The server reconstructs each entry from its stored source record. User additions carry a separate manual identifier and label.

Notification state is stored alongside its project. Reading notifications leaves the project version and modification date unchanged. A new draft, review or checklist completion replaces the previous update. Archiving hides the update and deleting the project removes it.

## Database

- `users` has a unique normalized email index. The API omits password hashes.
- `sessions` has a token digest as the primary key, an owner reference and a TTL index on expiry. Request handling also checks expiry.
- `projects` stores the original text, review, editable state, owner, timestamps, version and derived list statistics together. A compound index supports owner, archive state and update order.

MongoDB creates the collections and indexes at startup. The project list omits the original message and full review. Credentials and request bodies are excluded from application error logs.
