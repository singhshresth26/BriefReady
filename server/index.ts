import express from "express";
import next from "next";
import { env } from "./core/config";
import { connectDatabase } from "./core/database";
import { api } from "./api";

async function main() {
  const dev = !process.argv.includes("--production");
  Object.assign(process.env, { NODE_ENV: dev ? "development" : "production" });
  const { HOST: hostname, PORT: port } = env;
  const db = await connectDatabase(env.MONGODB_URI);
  const web = next({ dev, hostname, port });
  await web.prepare();
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", api(db));
  const handle = web.getRequestHandler();
  app.use((req, res) => handle(req, res));
  const server = app.listen(port, hostname, () =>
    console.log("BriefReady listening at http://" + hostname + ":" + port),
  );
  server.on("error", () => {
    console.error("Could not bind server port", port);
    process.exit(1);
  });
  const shutdown = async () => {
    server.close();
    await Promise.allSettled([db.close(), web.close()]);
    process.exit(0);
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
main().catch((error) => {
  console.error(
    "Could not start BriefReady. Check MongoDB, server/.env and the Next.js build.",
    error.name,
  );
  process.exit(1);
});
