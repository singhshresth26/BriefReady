import { test, expect } from "@playwright/test";
import express from "express";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { connectDatabase } from "../server/core/database";

// This suite runs its own real Express instance against the isolated test database.
// Only the external providers are substituted. No issue or card is published.
test("local language choice, sharing, connected exports and repeat protection", async ({
  baseURL,
  page,
  request,
}) => {
  test.setTimeout(75000);
  Object.assign(process.env, {
    APP_ORIGIN: baseURL,
    GITHUB_CLIENT_ID: "test-id",
    GITHUB_CLIENT_SECRET: "test-secret",
    TRELLO_APP_KEY: "test-app",
    GROQ_API_KEY: "",
  });
  const { api } = await import("../server/api");
  const db = await connectDatabase("mongodb://127.0.0.1:27017/briefready_e2e");
  const app = express();
  app.use("/api", api(db));
  const listener = app.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const addr = listener.address();
  if (!addr || typeof addr === "string") throw Error("Failed to listen");
  const host = "http://127.0.0.1:" + addr.port;
  const email = randomUUID() + "@example.invalid";
  const original = global.fetch;
  const board = "a".repeat(24),
    list = "b".repeat(24);
  const writes: { url: string; body: Record<string, string> }[] = [];
  let githubState = "";
  try {
    global.fetch = async (input, init) => {
      const url = String(input);
      if (url === "https://github.com/login/oauth/access_token") {
        const fields = new URLSearchParams(String(init?.body));
        if (!fields.get("code_verifier") || fields.get("code") !== "approved")
          return new Response(null, { status: 403 });
        return Response.json({ access_token: "test-session" });
      }
      const headers = new Headers(init?.headers);
      if (url.startsWith("https://api.github.com/"))
        expect(headers.get("authorization")).toBe("Bearer test-session");
      if (url.startsWith("https://api.trello.com/"))
        expect(headers.get("authorization")).toContain('oauth_token="trello-grant"');
      if (url === "https://api.github.com/user") return Response.json({ login: "coder" });
      if (url.includes("/members/me?")) return Response.json({ username: "design" });
      if (url.includes("/members/me/boards?")) return Response.json([{ id: board, name: "Team board" }]);
      if (url.includes("/boards/" + board + "/lists?"))
        return Response.json([{ id: list, name: "To do" }]);
      if (init?.method === "POST") {
        writes.push({ url, body: JSON.parse(String(init.body)) });
        if (url === "https://api.github.com/repos/team/site/issues")
          return Response.json({ number: 128 }, { status: 201 });
        if (url === "https://api.trello.com/1/cards") return Response.json({ shortLink: "newCard" });
      }
      throw Error("Unexpected external request in integration test");
    };
    const register = await page.request.post(host + "/api/auth/register", {
      data: { name: "Creator", email, password: randomUUID() },
    });
    expect(register.status()).toBe(201);
    const response = await page.request.post(host + "/api/projects", {
      data: {
        title: "Private studio",
        client: "Confidential client",
        message:
          "Bhai website chahiye. Login nahi chahiye. Payment gateway bhi chahiye. Budget 25k hai.",
        mode: "standard",
      },
    });
    expect(response.status()).toBe(201);
    const project = await response.json();
    const path = "/workspace/" + project.id;
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      const result = await route.fetch({ url: host + url.pathname + url.search });
      await route.fulfill({ response: result });
    });
    await page.route("https://github.com/login/oauth/authorize**", (route) => {
      const params = new URL(route.request().url()).searchParams;
      githubState = params.get("state")!;
      return route.fulfill({
        status: 302,
        headers: { location: params.get("redirect_uri") + "?state=" + githubState + "&code=approved" },
      });
    });
    await page.route("https://trello.com/1/authorize**", (route) => {
      const back = new URL(route.request().url()).searchParams.get("return_url");
      return route.fulfill({ status: 302, headers: { location: back + "#token=trello-grant" } });
    });
    await page.goto(path);
    await page.getByRole("tab", { name: "Reply" }).click();
    await expect(page.locator(".preview")).toContainText("Namaste");
    await expect(page.locator(".reply-language option:checked")).toHaveText("Auto · Hinglish");
    await button("Create client link").click();
    const link = await page.getByLabel("Client answer link").inputValue();
    const shareUrl = host + "/api/share/" + link.split("/").at(-1);
    const shared = await (await request.get(shareUrl)).json();
    expect(shared.questions.join(" ")).toContain("chahiye");
    expect(Object.keys(shared)).toEqual(["questions"]);
    const client = await page.context().newPage();
    await client.route("**/api/share/**", async (route) => {
      const response = await route.fetch({ url: shareUrl });
      await route.fulfill({ response });
    });
    await client.goto(link);
    await expect(client.getByRole("main")).toHaveAttribute("lang", "hi-Latn");
    await client.getByRole("button", { name: "Abhi nahi pata" }).first().click();
    await expect(client.getByRole("textbox").first()).toHaveValue("Abhi nahi pata");
    await expect(client.getByRole("button", { name: "Jawab bhejein" })).toBeEnabled();
    await client.close();
    const language = page.getByLabel("Reply language");
    await language.selectOption("Tamil");
    await expect(page.locator(".preview")).toContainText("வணக்கம்");
    await expect(button("Create client link")).toBeVisible();
    expect((await request.get(shareUrl)).status()).toBe(410);
    await page.reload();
    await page.getByRole("tab", { name: "Reply" }).click();
    await expect(language).toHaveValue("Tamil");
    await page.getByRole("tab", { name: "Checklist" }).click();
    await button("GitHub Issues").click();
    const repo = page.getByLabel("GitHub repository");
    await repo.fill("team/site");
    await expect(page.getByRole("link", { name: "Open draft" }).first()).toHaveAttribute(
      "href",
      /github.com\/team\/site\/issues\/new/,
    );
    await button("Connect GitHub for bulk creation").click();
    await expect(page.getByText("Connected as coder")).toBeVisible({ timeout: 12000 });
    expect(
      (
        await page.request.post(host + "/api/connections/finish", {
          data: { service: "github", state: githubState, grant: "approved" },
        })
      ).status(),
    ).toBe(400);
    await repo.fill("https://github.com/team/site");
    const exportTasks = page.locator(".export-row input");
    await exportTasks.first().check();
    expect(writes).toHaveLength(0);
    await button("Create 1 issue").click();
    await expect(page.getByRole("link", { name: "View issue" })).toHaveAttribute(
      "href",
      "https://github.com/team/site/issues/128",
    );
    const state = await (await page.request.get(host + "/api/projects/" + project.id)).json();
    const saved = await (await page.request.get(host + "/api/connections/exports/" + project.id)).json();
    const endpoint = host + "/api/connections/exports/" + project.id;
    const data = {
      row: saved[0].row,
      version: state.version,
      service: "github",
      destination: "team/site",
      consent: true,
    };
    expect((await request.post(endpoint, { data })).status()).toBe(401);
    expect((await page.request.post(endpoint, { data: { ...data, consent: false } })).status()).toBe(
      400,
    );
    expect(
      (await page.request.post(endpoint, { data: { ...data, version: state.version - 1 } })).status(),
    ).toBe(409);
    expect((await page.request.post(endpoint, { data: { ...data, row: "not-a-task" } })).status()).toBe(
      400,
    );
    expect((await page.request.post(endpoint, { data })).status()).toBe(200);
    expect(writes).toHaveLength(1);
    expect(Object.keys(writes[0].body).sort()).toEqual(["body", "title"]);
    await button("Disconnect").click();
    await expect(button("Connect GitHub for bulk creation")).toBeVisible();
    await button("Done").click();
    await button("Trello").click();
    await expect(page.getByRole("link", { name: "Open draft" }).first()).toHaveAttribute(
      "href",
      /trello.com\/add-card/,
    );
    await button("Connect Trello for bulk creation").click();
    await expect(page.getByText("Connected as design")).toBeVisible({ timeout: 12000 });
    await page.getByLabel("Trello board").selectOption(board);
    await page.getByRole("combobox", { name: "List", exact: true }).selectOption(list);
    await exportTasks.first().check();
    await button("Create 1 card").click();
    await expect(page.getByRole("link", { name: "View card" })).toHaveAttribute(
      "href",
      "https://trello.com/c/newCard",
    );
    expect(writes).toHaveLength(2);
    expect(writes[1].body.idList).toBe(list);
    expect(JSON.stringify(writes)).not.toMatch(
      /Confidential|Private studio|25k|Login|test-secret|trello-grant/,
    );
    await page.setViewportSize({ width: 360, height: 735 });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
    await button("Done").click();
  } finally {
    global.fetch = original;
    await page.close();
    listener.close();
    const user = await db.users.findOne({ email });
    if (user) {
      await db.projects.deleteMany({ ownerId: user._id });
      await db.sessions.deleteMany({ userId: user._id });
      await db.users.deleteOne({ _id: user._id });
    }
    await db.close();
  }
});
