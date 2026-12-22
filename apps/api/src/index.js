import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { authRoutes } from "./routes/auth.js";
import { sourceRoutes } from "./routes/sources.js";
import { collectionRoutes } from "./routes/collection.js";
import { draftRoutes } from "./routes/drafts.js";
import { publicRoutes } from "./routes/public.js";
import { adminRoutes } from "./routes/admin.js";
import { adminCategoryRoutes } from "./routes/categories.js";
import { runCollector } from "./jobs/collector.js";
import { runAnalyzer } from "./jobs/analyzer.js";
import { runWriter } from "./jobs/writer.js";
import { getDb } from "@news-ai/database";
import { jsonError } from "./utils/http.js";

const app = new Hono();

app.use("*", secureHeaders());
app.use("/api/*", async (c, next) => {
  const configured = (c.env.WEB_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed =
    configured.length > 0
      ? configured
      : [
          "https://news-ai-web.asrafulhoda789.workers.dev",
          "http://127.0.0.1:5173",
          "http://localhost:5173",
        ];
  return cors({
    origin: (origin) => (allowed.includes(origin) ? origin : ""),
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "x-bootstrap-secret"],
  })(c, next);
});

app.get("/api/health", (c) => c.json({ ok: true, service: "news-ai-api" }));

// Public routes must be registered BEFORE the /api mounts below: those mounts
// apply admin auth via a "*" wildcard (draftRoutes/collectionRoutes), which would
// otherwise also protect /api/public/* and return 401 to anonymous readers.
app.route("/api/auth", authRoutes);
app.route("/api/sources", sourceRoutes);
app.route("/api/public", publicRoutes);
app.route("/api", collectionRoutes);
app.route("/api", draftRoutes);
app.route("/api/admin", adminRoutes);
app.route("/api/admin", adminCategoryRoutes);

app.notFound((c) => jsonError(c, 404, "Not found."));
app.onError((err, c) => {
  console.error(err);
  const status = err.status || 500;
  const message =
    status >= 500 ? "Internal server error." : err.message || "Request failed.";
  return jsonError(c, status, message);
});

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    const db = getDb(env);
    ctx.waitUntil(
      (async () => {
        try {
          const collect = await runCollector(db, env, { trigger: "cron" });
          const analyze = await runAnalyzer(db, env, { trigger: "cron" });
          const write = await runWriter(db, env, {
            trigger: "cron-auto-draft",
          });
          return { collect, analyze, write };
        } catch (err) {
          console.error("Cron pipeline failed:", err);
        }
      })(),
    );
  },
};
