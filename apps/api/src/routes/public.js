import { Hono } from "hono";
import { getDb, schema } from "@news-ai/database";
import { desc, eq, and } from "drizzle-orm";
import { ok, jsonError } from "../utils/http.js";
import { OFFICIAL_CATEGORIES } from "@news-ai/shared";

export const publicRoutes = new Hono();

publicRoutes.get("/news", async (c) => {
  const db = getDb(c.env);
  const category = c.req.query("category");
  const rawLimit = Number(c.req.query("limit") ?? 20);
  const rawOffset = Number(c.req.query("offset") ?? 0);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), 50)
    : 20;
  const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;

  const where = category
    ? eq(schema.publishedNews.category, category)
    : undefined;
  const items = await db
    .select()
    .from(schema.publishedNews)
    .where(where)
    .orderBy(desc(schema.publishedNews.publishedAt))
    .limit(limit)
    .offset(offset);
  return ok(c, { items: items.map(mapPublished) });
});

publicRoutes.get("/news/:slug", async (c) => {
  const db = getDb(c.env);
  const rows = await db
    .select()
    .from(schema.publishedNews)
    .where(eq(schema.publishedNews.slug, c.req.param("slug")))
    .limit(1);
  const item = rows[0];
  if (!item) return jsonError(c, 404, "সংবাদটি পাওয়া যায়নি।");
  return ok(c, { item: mapPublished(item) });
});

publicRoutes.get("/categories", async (c) => {
  return ok(c, { items: OFFICIAL_CATEGORIES });
});

publicRoutes.get("/category/:slug/news", async (c) => {
  const db = getDb(c.env);
  const slug = c.req.param("slug");
  const category = OFFICIAL_CATEGORIES.find((c) => c.slug === slug)?.key;
  if (!category) return jsonError(c, 404, "বিভাগটি পাওয়া যায়নি।");
  const rawLimit = Number(c.req.query("limit") ?? 20);
  const rawOffset = Number(c.req.query("offset") ?? 0);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), 50)
    : 20;
  const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;
  const items = await db
    .select()
    .from(schema.publishedNews)
    .where(eq(schema.publishedNews.category, category))
    .orderBy(desc(schema.publishedNews.publishedAt))
    .limit(limit)
    .offset(offset);
  return ok(c, { items: items.map(mapPublished), category });
});

function mapPublished(row) {
  return {
    ...row,
    keywords: safeJson(row.keywords, []),
    sourceUrls: safeJson(row.sourceUrls, []),
    imageUrl: row.imageUrl || null,
  };
}
function safeJson(v, fallback) {
  try {
    return typeof v === "string" ? JSON.parse(v) : (v ?? fallback);
  } catch {
    return fallback;
  }
}
