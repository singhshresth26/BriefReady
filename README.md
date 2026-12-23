# BriefReady

BriefReady is a full-stack workspace for freelancers and studios. Create an account, save a client request and turn it into a source-linked brief, a deliverables checklist and a reply. Projects start empty and belong to the signed-in account.

## Project team

**Team SDLC** built BriefReady for the CodeUnited India Hackathon. The team members are Sparsh Gupta, Aryan Thakur, Bhaskar Kumar and Shresth Singh.

[View the project on GitHub](https://github.com/SparshGupta78/CodeUnited-India-Hackathon)

## Run locally

Use Node.js 22.12 or newer, npm and a running MongoDB instance. The repository includes a lockfile. The default MongoDB URI is `mongodb://127.0.0.1:27017/briefready`.

```sh
npm ci
npm run dev
```

Open [the workspace](http://127.0.0.1:3000/workspace), select **Create account** and choose **New project**. You can save a draft with just a project name. To run a review, paste the original message and select **Review request**.

Use the npm scripts to run both Next.js and Express on one port. Running Next.js alone skips the API. If MongoDB is unavailable, startup fails with a database error. The app never switches to hardcoded project records.

## Backend configuration

The private configuration file is `server/.env`. If it is missing in a fresh checkout, copy `server/.env.example` to `server/.env`. Environment variables set by the host take precedence. Restart the server after editing the configuration.

| Setting        | Purpose                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`  | MongoDB connection string including the database name                                                                                  |
| `HOST`, `PORT` | Listening interface and port, defaulting to `127.0.0.1` and `3000`                                                                     |
| `APP_ORIGIN`   | Public origin such as `https://briefready.example.com` when using a reverse proxy. Leave blank for direct local access.                |
| `GROQ_API_KEY` | Optional server-only Groq API key. Leave blank to offer Standard review only.                                                          |
| `GROQ_MODEL`   | A Groq model supporting [strict structured outputs](https://console.groq.com/docs/structured-outputs). Defaults to `qwen/qwen3.8-27b`. |

Standard review requires no AI credentials or model installation. To enable optional assistance, set `GROQ_API_KEY` in `server/.env`, restart and reload the workspace. Keep secrets out of Git and client-exposed environment variables.

## Checklist exports

In **Checklist**, choose **GitHub Issues** or **Trello**. You can open a [GitHub issue draft](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue) or [Trello card draft](https://developer.atlassian.com/cloud/trello/guides/client-js/client-js-reference/) for a single task without configuring an app. Review the draft and submit it on the destination site. Draft URLs include the selected task text, which can appear in browser history. Trello drafts also include the BriefReady home page address.

To enable direct creation, set `APP_ORIGIN` in `server/.env` to the exact origin users visit, including the port if needed. Use HTTPS in production. Configure either service independently.

- For [GitHub App authorization](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app), set the user callback URL to `<APP_ORIGIN>/connect/github`. Grant read and write access to Issues and install the app on the repositories that need it. Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
- For [Trello authorization](https://developer.atlassian.com/cloud/trello/guides/rest-api/authorization/), register a Power-Up, add the same origin to the app key’s allowed origins and set `TRELLO_APP_KEY`. The return page is `<APP_ORIGIN>/connect/trello`.

Restart the server. In **Checklist**, connect your account, choose a repository or board and list, select unfinished tasks, then select **Create**. Only selected task text goes into the new issues or cards. This is a one-way export. BriefReady saves the resulting links and prevents sending the same unchanged task twice to one destination. If a request times out, check the destination before retrying.

Connections last up to 55 minutes in the signed-in session. Signing out, disconnecting or restarting the server clears local access. Access tokens live in one server process. Use a single process or sticky sessions for this feature.

## Workflow

Visitors can open `/login` or `/signup`, or try their own message at `/#preview` without an account. The preview runs the standard review without saving a project. **Use in a project** temporarily keeps the text in the current tab during sign-in. The editor reads it once and discards transfers older than 15 minutes.

1. Save a named draft or run a review. Client name is optional.
2. Select a quote in **Breakdown** to locate it in the original message. Select an underlined phrase to return to its finding. On a phone, the source opens in a drawer.
3. Edit a **Brief** entry. A linked task also changes in **Checklist** and carries an edit label. Reset restores the original evidence-backed value. Review changes autosave. Wait for **Saved** before leaving.
4. Select, edit and reorder follow-ups in **Reply**. Copy chat or email text. The brief, checklist and reply each have their own copy action. Nothing is sent automatically.
5. Return to **Projects** to search, rename, archive, restore or permanently delete a project. Toggle deck view to flip through your own projects. Editing and rerunning a source request replaces its current review after confirmation.

**Import PDF or text** reads a text-based PDF, TXT or Markdown file in your browser. You can also drop the file onto the message field. Review the extracted text and select **Add to message** to append it to what you typed. The original file stays on the device. The import limit is 8 MB and PDFs may have up to 40 pages. Image-only scans and screenshots need to be transcribed first.

In **Reply**, **Auto** matches the client’s language using the latest substantial pasted reply or the original request. You can save a different choice per project. English, Hinglish, Hindi, Tamil, Telugu, Marathi and Bengali are supported for common request phrases and standard follow-up questions. Your edits, custom questions and unrecognized prompts keep their wording. Check the preview before sharing. The client answer form uses the same language for guidance, buttons and quick answers. A change to the shared question text closes the old client link.

Use **Reply** to create a single-use link for selected questions. The client needs no account. Changing the wording, selection or order of shared questions closes the old link. WhatsApp and email actions open prefilled drafts. They include the link when it was created in the current view. Only the digest is saved, so a link cannot be recovered after reload. The link expires after seven days or when replaced, revoked, answered, archived or superseded by another request. Share links use the same origin as the website. For clients on other devices, host the application on a reachable HTTPS domain and set `APP_ORIGIN` accordingly. A localhost link only works on the host computer.

Use **Paste client reply** to compare another message with the existing review. **History** records answers, conflicts and changes. New requests stay separate from confirmed tasks. Readiness counts confirmed and excluded details toward the score. Pricing questions weigh twice as much as ordinary open questions and conflicts weigh three times as much. The percentage describes completeness of the review. It cannot predict delivery time or profit.

On an **Added work** item in Breakdown, accept it as a task, exclude it or make it a paid option. Revisit it with **Change**. Paid options start outside the quoted work. Enable them under **Proposal → Estimate extra work** to include them. Set your hours and rate, then apply the low or high estimate to the quote. Changing an option never automatically updates the fee.

**Proposal** saves the quote, dates, approval criteria, assumptions, change terms and payment split. Check the paper preview before sharing. Save keeps the editor open. Print or save a PDF from the print dialog. The private rate and hour calculations are excluded. Download the brief or checklist as Markdown, the checklist as CSV and the proposal expiry as a calendar event.

**Create approval link** shares the saved paper preview. Anyone with the link can read the terms and approve once by typing a name and checking the confirmation box. This records a name and timestamp without independently verifying identity. The approval window closes after seven days or at the end of the validity date in UTC, whichever is earlier. Visible scope edits, a new client message, replacement, revocation or archiving close the link. Approved copies stay available to the project owner in Proposal, even after further edits. Deleting the project also deletes its receipts.

**My projects** shows totals across all matching projects, including those on other pages. Proposal values are grouped by currency. Average readiness omits drafts. Extra requests count additions in the revision history, including those already resolved. Use **Copy follow-up** on a waiting project to draft a reminder. Press Ctrl K or Command K to open search and review actions.

Signed-in users see temporary toasts for saved drafts, reviews, client answers, follow-ups, approvals and finished checklists. The app acknowledges delivered updates automatically. Client replies and answers remain in the project’s History.

## Architecture

- `app/` contains the Next.js App Router pages, layouts, Tailwind styles and responsive components’ styles.
- `components/` contains the React account forms, dashboard, project editor, source navigation, copy controls and autosave hook.
- `lib/` contains the shared TypeScript types, edit serialization, plain-text and Markdown formatters, readiness logic and browser API client.
- `server/core/` handles configuration, MongoDB, error mapping and HTTP guards. Express mounts the API before the Next.js handler.
- `server/auth/` handles registration, Argon2id password verification and opaque HTTP-only sessions. Session tokens are stored as digests in MongoDB with a seven-day expiry. Logout invalidates the active token.
- `server/projects/` validates input with Zod and scopes each query to the current account. Version checks prevent stale overwrites. The editor sends changes separately from server-owned source evidence.
- `server/integrations/` manages session connections, validates destinations and records checklist exports.
- `server/reviews/` contains the standard analyzer and the optional Groq API adapter. Source positions are verified against the exact input. Unsupported AI-only findings remain open for human review.
- `tests/` and `e2e/` contain synthetic test fixtures and automated checks. No fixtures are seeded into the app.
- [API reference](docs/api.md) describes the endpoints and stored records. [Artwork notes](docs/artwork.md) explain the gradient pattern and scroll effect. Fonts come from Fontsource and icons from Lucide.

## Privacy and limits

The server stores project messages, findings and edits in MongoDB until the owner deletes the project. Archiving keeps the data. Keep sensitive information out of client requests. Standard review uses rules on the server. It can miss unusual phrasing, domain-specific work and decisions made in other conversations. Language detection and recognition of common phrases use pattern matching. Select the sender to omit from a pasted conversation and verify the cleaned text. Speech input is optional and depends on the browser. Skipping a question leaves it open. Definite client answers update readiness, while uncertain replies stay open.

An AI-assisted first review sends the client message to Groq with consent. From a reviewed project, select **AI check** beside History to inspect the saved conversation and give permission for a separate check. Each check saves the latest report, leaving edits, tasks, existing questions and proposals intact. Select suggested questions and choose **Add to reply** to put them in the editable draft. New replies make the previous report out of date until you check again.

The adapter requests structured output with a 12-second timeout. If Groq is unavailable, a first review falls back to an editable partial review, and a failed workspace check leaves the last report intact. See [Groq’s data policy](https://console.groq.com/docs/your-data) for retention and data controls. No local model is downloaded.

## Checks and production

```sh
npm run check
npm start
```

`npm run check` runs TypeScript, Vitest, an optimized Next.js build and Playwright. The browser suite uses Google Chrome, a temporary server on port 3118 and the separate local `briefready_e2e` database. Test accounts and their records are removed after the suite. Provider tests use mocked replies. Set `CHROME_CHANNEL` to another installed Playwright channel if necessary. For formatting use `npm run format:check`.

To test live AI checks after building, run `npm run test:e2e` with `BRIEFREADY_TEST_GROQ=1` and a configured Groq key. This opt-in run sends a synthetic enquiry to Groq and uses your API quota. Leave the flag unset for normal tests.

For production use `npm run build` followed by `npm start` on a persistent Node.js host. Stop the development server first when using the same port. Configure HTTPS, an explicit public origin, database access controls, backups and secrets on the host. Authentication supports password registration and sign-in. Email verification and password recovery are outside this build. The rate limiter is per process, so deployments with multiple replicas need a shared rate-limit store.
