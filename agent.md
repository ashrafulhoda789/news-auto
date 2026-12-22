# AI News Automation Platform

## Complete Product, Workflow, Architecture & Implementation Specification

**Document type:** Build specification for an AI coding agent\
**Project type:** Working demo prototype\
**Primary language:** Bangla news content\
**Publishing model:** AI-assisted, admin-approved\
**Target AI inference budget:** Free-tier model usage where available;
no assumption of unlimited free tokens\
**Package manager:** Bun (not pnpm)

------------------------------------------------------------------------

## 1. Project objective

Build a simple, reliable AI-assisted **Bangla News Collection and
Editorial Publishing Platform**.

The entire product must be Bangla-first. All user-facing content on
both the public news portal and the admin dashboard must be displayed in
Bangla by default. This includes navigation, menus, buttons, form
labels, placeholders, table headings, status labels, validation errors,
notifications, empty states, help text and dashboard summaries.

The system must:

1. Collect news metadata from configured and authorized news sources.
2. Detect duplicate stories and group reports about the same event.
3. Analyze relevance, newsworthiness and source reliability.
4. Generate original, natural and readable Bangla news drafts with
   Bangla SEO metadata.
5. Save each generated article as a draft for human editorial review.
6. Allow an authenticated admin to edit, approve, reject and publish
   the article through a Bangla-language dashboard.
7. Display published articles on a clean, responsive Bangla news
   landing page and Bangla article detail pages.
8. Track collection jobs, AI usage, failures and editorial decisions,
   presenting those details to admins in Bangla.

### Mandatory language requirements

- The public website's default and primary language is Bangla
  (`bn-BD`). Do not build an English-first portal.
- All generated headlines, article bodies, excerpts, captions, SEO
  titles, meta descriptions, keywords and category labels must be in
  standard, natural Bangla.
- All public and admin UI text must be Bangla. Do not leave default
  English labels from templates or component libraries.
- Use a Unicode Bangla-compatible font with correct conjunct letters,
  punctuation, line-height and readable rendering on desktop and mobile.
- Preserve proper nouns, personal names, organization names, place
  names, brand names and official titles accurately. Do not mistranslate
  names. English may appear only when it is part of an official name,
  source/brand name, URL, unavoidable technical identifier or a
  quotation that is explicitly approved and accurately attributed.
- Use Bangla numerals or Arabic numerals consistently according to the
  editorial style setting; do not change dates or numeric facts.
- The AI Writer prompt must explicitly require Bangla output.
- Validate AI output before saving: required editorial fields must be
  Bangla, and accidental English-only paragraphs or English placeholder
  text must be flagged for regeneration or admin review. Do not reject
  legitimate proper nouns, URLs or necessary acronyms.
- Source titles and source metadata may be stored in their original
  language for traceability, but the public-facing article generated
  from permitted material must be in Bangla.
- Keep internal code identifiers, database columns, API paths, logs and
  developer documentation in English where appropriate; the Bangla
  requirement applies to user-facing product text and news content.

**The AI must never publish directly.** Only an authenticated admin can
publish a draft.

This is a demo prototype, but implement the core workflow with
production-minded validation, authorization, error handling and data
integrity.

------------------------------------------------------------------------

## 2. Non-goals and important boundaries

-   Do not build a fully autonomous publishing system.
-   Do not treat an AI-generated reliability score as proof that a story
    is true.
-   Do not copy full copyrighted articles from news publishers.
-   Do not bypass paywalls, login controls, CAPTCHAs, robots
    restrictions or technical access controls.
-   Do not assume that an RSS feed grants permission to republish its
    content.
-   Do not scrape a publisher unless its terms and permission allow the
    intended access and use.
-   Do not generate or invent quotations, facts, statistics, names,
    dates or locations.
-   Do not add paid services unless required and explicitly approved.
-   Do not introduce Redis, a separate queue product or unnecessary
    infrastructure for the demo.

Use RSS/API feeds and source material only where access and intended use
are permitted. Store source attribution and links. For sources such as
Prothom Alo and bdnews24.com, confirm publisher terms and obtain the
necessary permission/licence before using their content commercially. If
permission is not confirmed, keep the source disabled or use it only in
a permitted metadata/link-only mode.

------------------------------------------------------------------------

## 2.1. News source registry

Seed the source-management system with these 11 suggested Bangladeshi
news portals. These are initial source records, not permission to scrape
or republish their content.

1. Prothom Alo
2. bdnews24
3. Banglanews24
4. Manabzamin
5. Desh Rupantor
6. Bangla Tribune
7. Ittefaq
8. Kalbela
9. Bangladesh Pratidin (BD-pratidin)
10. Jugantor
11. Somoy News

For each source, create an editable admin record with its display name,
optional homepage URL, verified feed/API URL, source type (`rss`, `api`
or `manual`), permission status, enabled state, language, fetch interval,
last fetch time, last successful fetch time, last error, and permission
notes/reference.

Do not invent feed URLs or assume every portal provides a public RSS
feed. Seed unverified sources as disabled with `pending_review`
permission status. Activate full-content processing only after the
publisher's terms and the intended use have been checked. If only
metadata and links are permitted, store only permitted metadata and the
original URL; do not use that source as input for full-article rewriting.
Never bypass paywalls, logins, CAPTCHAs, robots restrictions or other
access controls.

## 2.2. Official news categories and collection targets

Use these exact Bangla category labels throughout the admin dashboard,
draft editor, API validation and public website:

1. জাতীয়
2. রাজনীতি
3. মানবাধিকার
4. দেশ-বিদেশের খবর
5. মতামত
6. সংস্কৃতি
7. খেলা
8. ব্যবসা
9. প্রযুক্তি
10. বিনোদন
11. মুক্তিযুদ্ধ
12. শোকবার্তা
13. প্রবন্ধ
14. বিজ্ঞান
15. সাংগঠনিক

Create stable internal category keys/slugs while preserving the exact
Bangla display labels. Do not silently rename, merge or translate these
categories. Admins can map each source's category labels to this official
list.

**Collection target:** For each scheduled or manually triggered
collection-and-drafting run, aim to create 1 or 2 eligible news items
per category. Make the target configurable per category (allowed values:
1 or 2), with a global maximum of 2 new drafts per category per run.
Default target: 1. If a category has no eligible, permitted, sufficiently
supported new story, create no draft for that category and record
`no_eligible_item` in the job summary. This is a target, not a guarantee:
never fabricate or recycle an old story just to fill the quota.

Apply category mapping and per-category limits after deduplication and
eligibility checks. Count only newly created drafts toward the target,
not duplicates, rejected stories or previously processed drafts. Use
fair selection across enabled sources so one publisher does not dominate
a category. Do not assign multiple categories to a story unless the
admin explicitly enables multi-category tagging.

For `মতামত`, `প্রবন্ধ` and `শোকবার্তা`, do not generate an article by
rewriting a copyrighted column, essay or obituary. Use appropriately
licensed/permissioned material, or create a link-only metadata record
where permitted. Never invent obituary details or statements.

------------------------------------------------------------------------

## 3. Required technology stack

### Frontend

-   Vinext (Next.js-compatible framework running on Vite)
-   React
-   Tailwind CSS
-   shadcn/ui
-   JavaScript ES Modules (do not use TypeScript unless explicitly
    requested later)

### Backend

-   Hono.js
-   REST API
-   Zod for request and AI output validation

### Database

-   Cloudflare D1 (SQLite)
-   Drizzle ORM
-   Drizzle Kit for schema and migrations

### Runtime and infrastructure

-   Cloudflare Workers
-   Cloudflare Cron Triggers for scheduled collection
-   D1-backed job records for basic job coordination
-   Bun for package management, scripts and local development

### AI

-   Vercel AI Gateway
-   NVIDIA Nemotron free model, using the current model identifier
    verified in Vercel's model catalogue at implementation time.
-   Keep provider and model configurable through environment variables.
-   Do not hardcode assumptions that a free model, its ID, rate limits
    or availability will remain unchanged.

Use the Vercel AI SDK only if it is compatible with the chosen Gateway
integration and the Cloudflare Workers runtime. Keep AI calls
server-side. Never expose the API key in browser code.

------------------------------------------------------------------------

## 4. Monorepo structure

Use **Bun workspaces**, not pnpm.

Suggested repository:

``` text
news-ai-platform/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── page.jsx
│   │   │   │   ├── news/[slug]/page.jsx
│   │   │   │   └── admin/
│   │   │   │       ├── login/page.jsx
│   │   │   │       ├── page.jsx
│   │   │   │       ├── sources/page.jsx
│   │   │   │       ├── collected-news/page.jsx
│   │   │   │       ├── drafts/page.jsx
│   │   │   │       ├── drafts/[id]/page.jsx
│   │   │   │       ├── published/page.jsx
│   │   │   │       └── activity/page.jsx
│   │   │   ├── components/
│   │   │   ├── lib/
│   │   │   └── styles/
│   │   ├── public/
│   │   └── ...
│   └── api/
│       ├── src/
│       │   ├── index.js
│       │   ├── routes/
│       │   ├── middleware/
│       │   ├── agents/
│       │   ├── services/
│       │   ├── jobs/
│       │   └── utils/
│       └── ...
├── packages/
│   ├── database/
│   │   ├── src/
│   │   │   ├── schema/
│   │   │   ├── client.js
│   │   │   └── index.js
│   │   └── drizzle.config.js
│   ├── validators/
│   │   └── src/
│   └── shared/
│       └── src/
├── package.json
├── bun.lock
├── bunfig.toml
├── README.md
└── .env.example
```

The exact file structure can be adjusted if required by the current
Vinext or Cloudflare tooling, but keep the separation between web, API,
database and shared validation.

### Workspace rules

-   Root `package.json` must declare Bun workspaces for `apps/*` and
    `packages/*`.
-   Use `bun install`, `bun run`, `bun add` and `bunx`.
-   Commit `bun.lock`.
-   Do not generate `pnpm-lock.yaml`, `package-lock.json` or yarn
    lockfiles.
-   Avoid duplicating shared schemas and types between web and API.
-   Use JavaScript ES modules consistently.

------------------------------------------------------------------------

## 5. High-level system architecture

``` text
Authorized RSS feeds / permitted APIs
                 |
                 v
        News Collector Service
                 |
                 v
       collected_news (D1)
                 |
                 v
     Rule-based pre-filtering
       - URL deduplication
       - normalized title hash
       - basic relevance rules
                 |
                 v
        AI News Analyzer
       - event similarity
       - relevance assessment
       - source assessment
       - uncertainty flags
                 |
          +------+------+
          |             |
        Reject        Accept / Review
          |             |
          v             v
      Stored status   AI News Writer
                          |
                          v
                    Draft Validator
                          |
                          v
                    news_drafts
                          |
                          v
                    Admin Dashboard
                          |
                   Admin review/edit
                          |
                   Admin clicks Publish
                          |
                          v
                   published_news
                          |
                          v
              Public news landing page
                 and article pages
```

### Architectural principle

The workflow is deterministic and orchestrated by application code.
"Agents" are specialized AI tasks, not independent autonomous services.

-   Collector: normal code; no AI call.
-   Analyzer: AI task after inexpensive rule-based filtering.
-   Writer: AI task for accepted stories.
-   Draft validation: Zod and deterministic checks first; do not call AI
    again unless a clear need exists.

------------------------------------------------------------------------

## 6. Detailed workflow

### 6.1 Source management

Admin can:

-   Add a source name.
-   Add an RSS/API URL.
-   Set source language.
-   Set source category or region.
-   Enable/disable the source.
-   Set collection interval.
-   Set source permission notes and status.
-   Trigger a manual collection run.

Each source should have a permission state such as: - `approved` -
`metadata_only` - `pending_review` - `disabled`

Do not allow a source in `pending_review` or `disabled` state to enter
article generation.

### 6.2 News collection

The collector runs on a schedule, initially every 15 minutes, and can
also be triggered manually by an admin.

For each enabled and approved source:

1.  Fetch the feed/API with a timeout.
2.  Parse the response safely.
3.  Validate the item URL and date.
4.  Normalize the canonical URL.
5.  Extract only permitted fields:
    -   title
    -   canonical URL
    -   source ID/name
    -   published timestamp
    -   permitted description/summary
    -   author, if supplied and permitted
    -   image URL, only if use is permitted
6.  Check whether the URL already exists.
7.  Calculate a normalized title hash.
8.  Save new items with `collected` status.
9.  Log source errors without stopping other sources.

Do not fetch full article pages by default. If a source explicitly
permits fetching more content, implement a source-specific adapter that
follows its terms. Respect rate limits and cache responses.

The collector must be idempotent: running it twice must not create
duplicate records.

### 6.3 Rule-based pre-filtering

Before any AI call:

-   Remove exact URL duplicates.
-   Identify normalized title duplicates.
-   Ignore items with missing or invalid URLs.
-   Ignore old items beyond a configurable age limit.
-   Apply configurable blocked-keyword and allowed-category rules.
-   Group obvious duplicate feed entries.

Only send candidates that pass the inexpensive rules to the AI analyzer.

### 6.4 Agent 1: News Analyzer

Input: - Candidate story metadata. - Permitted summary/description. -
Source identity and source reliability configuration. - Similar recent
stories from D1.

Tasks: 1. Determine whether the candidate is about an event already
represented in the database. 2. Identify likely duplicate or related
stories. 3. Assess relevance to the website's editorial scope. 4.
Suggest a category. 5. Explain why the story is or is not useful. 6.
Assess source/evidence status without claiming certainty. 7. Identify
claims that need admin verification.

Expected structured output:

``` json
{
  "decision": "accept",
  "duplicate": false,
  "relatedStoryIds": [],
  "relevanceScore": 82,
  "category": "technology",
  "reliabilityStatus": "unverified",
  "reason": "Relevant story; only one source is currently available.",
  "claimsToVerify": [
    "Confirm the announced date from an official source."
  ]
}
```

Allowed values: - `decision`: `accept`, `reject`, `needs_review` -
`reliabilityStatus`: `corroborated`, `partially_corroborated`,
`unverified`, `conflicting`

Important: - A single source cannot establish independent
corroboration. - A high relevance score does not mean a story is true. -
Do not silently discard potentially important but unverified stories;
use `needs_review`. - AI analysis must be validated with Zod. - Store
the model name, prompt version, output and processing time.

### 6.5 Duplicate and event grouping

Use multiple levels:

1.  Exact canonical URL match.
2.  Normalized title hash.
3.  Text similarity against recent stories.
4.  AI comparison only where rule-based similarity is ambiguous.

If multiple sources cover one event, store them as related source
records under one event/story group. Do not generate a separate article
for every duplicate report.

For the demo, a simple similarity implementation is sufficient. Do not
add a vector database or paid embedding service.

### 6.6 Agent 2: News Writer

Only accepted stories or stories explicitly allowed by admin review can
proceed.

The writer receives: - Selected story metadata. - Permitted source
summary/content. - Source URLs and names. - Analysis result. - Claims
that need verification. - Required language and editorial style.

Generate: - Bangla headline. - Original Bangla article. - Short
excerpt. - SEO title. - Meta description. - Keywords. - Category. -
Source attribution and source links.

Writing rules: - Write entirely in standard, natural Bangla
(বাংলা); do not generate an English article. - Headline, excerpt, body,
SEO title, meta description, keywords and category display value must
all be Bangla. - Use a concise, factual, neutral newsroom style. - Do
not reproduce the source article sentence by sentence. - Do not fabricate
facts, quotations, statistics or context. - Do not imply independent
verification when only one source is available. - Attribute claims to
their sources. - Preserve dates, names and numbers accurately. - If
information is missing, omit it or mark it for admin verification. -
Avoid sensational headlines and unsupported claims. - Keep source links
available to the editor. - Use natural Bangla appropriate for a news
publication.

Suggested output:

``` json
{
  "title": "বাংলা সংবাদ শিরোনাম",
  "slug": "bangla-news-headline",
  "excerpt": "সংবাদের সংক্ষিপ্ত সারাংশ।",
  "content": "সম্পূর্ণ সংবাদ প্রতিবেদন...",
  "seoTitle": "বাংলা ভাষায় SEO উপযোগী শিরোনাম",
  "metaDescription": "বাংলা ভাষায় সংবাদের সংক্ষিপ্ত SEO বিবরণ",
  "keywords": ["বাংলাদেশ", "প্রযুক্তি"],
  "category": "technology",
  "sourceAttribution": "প্রাপ্ত তথ্যের উৎস",
  "sourceUrls": ["https://example.com/story"]
}
```

Validate all output with Zod. Reject malformed output and allow a
limited retry. Do not save raw unvalidated model output as a publishable
draft.

### 6.7 Agent 3: Draft Validator

This is primarily a deterministic validation stage, not another
expensive AI call.

Check: - Required headline exists. - Slug is valid and unique. - Article
body is not empty. - Headline, excerpt, article body, SEO title and meta
description are written in Bangla, allowing proper nouns, URLs and
necessary acronyms. - No English template placeholder or accidental
English-only paragraph remains. - SEO title and meta description meet configured
length guidance. - Category is allowed. - Source URL is valid. - Source
attribution exists. - No required field is missing. - Article has not
already been drafted for the same event.

If validation fails: - Store a failure reason. - Keep the story out of
the publish queue. - Allow retry or admin intervention.

If validation passes: - Create a draft with status `pending_review`.

### 6.8 Admin review and publishing

Admin draft detail page must show:

-   Headline.
-   Article body.
-   Excerpt.
-   SEO fields.
-   Category.
-   Source name and original source links.
-   AI analysis summary.
-   Reliability status.
-   Claims needing verification.
-   Draft creation date.
-   Model and generation status.

Admin actions: - Edit headline and content. - Edit SEO fields. - Change
category. - Save changes. - Reject draft with a reason. - Approve and
publish.

**Publishing rules:** 1. Only authenticated admins can publish. 2. API
must re-check authorization on the server. 3. Only drafts in an eligible
review state can be published. 4. Publishing must be transactional or
use an equivalent safe database operation. 5. Slug must be unique. 6.
Store `publishedAt`, `publishedBy` and the final content snapshot. 7.
Prevent repeated clicks from creating duplicate published records. 8.
The AI service must not have permission to call the publish endpoint.

### 6.9 Public news website

Build a simple public landing page that displays only published news.

Required pages: - `/` --- public news landing page. - `/news/[slug]` ---
individual news detail page. - Optional category page,
e.g. `/category/technology`.

Landing page content: - Simple site header and logo/name. - Navigation
for news categories. - Main/featured latest article. - Latest news list
or grid. - Category sections if enough content exists. - Publication
date and source attribution. - Footer with basic links.

Article page: - Headline. - Publication date. - Category. - Article
body. - Source attribution and links. - Related published stories, if
available.

Never show collected, rejected, processing or draft articles publicly.

------------------------------------------------------------------------

## 7. UI/UX and visual design requirements

### Bangla-first interface and typography

- Set the product's default locale to `bn-BD`.
- Every visible public and admin interface label must be Bangla,
  including sidebar items, navigation, buttons, form labels, filters,
  tables, badges, dialogs, toast messages, errors and empty states.
- Use a reliable Unicode Bangla font (for example, Noto Sans Bengali
  or another properly licensed Bangla typeface) with suitable fallbacks.
- Test Bangla conjuncts, কার/ফলা, punctuation and line wrapping on
  common desktop and mobile viewport sizes.
- Keep English only for technical identifiers that users need to see,
  original brand/source names, URLs or necessary proper nouns.
- Do not use English sample/demo article content in the public UI.
  Seed demo articles and empty-state examples in Bangla.

### Overall design direction

The website and admin dashboard must be **simple, minimalistic, clean
and professional**.

Avoid: - Gradients of any kind. - Neon colours. - Excessive shadows. -
Glassmorphism. - Excessive rounded cards. - Overly decorative
illustrations. - Unnecessary animation. - Oversized headings. - Too many
dashboard cards. - Visually noisy layouts.

Use: - White or very light neutral background. - Dark charcoal text. -
Muted gray secondary text. - One restrained accent colour, such as dark
blue or teal. - Thin neutral borders. - Small, consistent corner
radii. - Clear typography and spacing. - Simple icons. - Responsive
layouts. - Good contrast and accessible focus states.

### Admin dashboard

Desktop layout: - Compact left sidebar. - Top bar with page title and
admin account. - Main content area. - Simple tables and status badges. -
Clear primary action buttons.

Sidebar: - Overview - News Sources - Collected News - AI Drafts - Review
Queue - Published News - Activity Logs - Settings

Dashboard overview should show only useful metrics: - New items
collected. - Drafts awaiting review. - Published articles. - Failed
jobs. - Recent activity.

Use tables for news lists. Avoid creating a separate large card for
every row.

### Public landing page

The public news page should look like a straightforward editorial/news
portal.

Design: - Simple header with publication name/logo. - Category
navigation. - Featured article area. - Latest news section. - Clean
article list with small thumbnails only when a licensed/approved image
exists. - Readable typography. - Clear date and category labels. -
Responsive mobile layout.

Do not invent a publication name or logo. Use a configurable placeholder
until the project owner supplies the actual branding.

### shadcn/ui components

Use components only where helpful: - Button - Input - Textarea -
Select - Dropdown Menu - Dialog - Alert Dialog - Table - Tabs - Badge -
Sheet - Skeleton - Toast/Sonner

Do not overuse cards, dialogs or decorative components.

------------------------------------------------------------------------

## 8. Database schema requirements

Use Drizzle ORM with Cloudflare D1.

Create at least these tables.

### `users`

-   `id`
-   `name`
-   `email` (unique)
-   `passwordHash` or fields required by selected auth solution
-   `role` (`admin` for the initial demo)
-   `createdAt`
-   `updatedAt`

### `news_sources`

-   `id`
-   `name`
-   `feedUrl`
-   `sourceType` (`rss`, `api`)
-   `language`
-   `permissionStatus`
-   `enabled`
-   `pollingIntervalMinutes`
-   `lastFetchedAt`
-   `lastError`
-   `createdAt`
-   `updatedAt`

### `collected_news`

-   `id`
-   `sourceId`
-   `externalId` (nullable)
-   `title`
-   `canonicalUrl`
-   `normalizedTitleHash`
-   `description`
-   `publishedAt`
-   `collectedAt`
-   `status`
-   `eventGroupId` (nullable)
-   `rawMetadata` (JSON text, only permitted metadata)
-   Unique constraint for source/canonical URL as appropriate.

### `news_analysis`

-   `id`
-   `collectedNewsId`
-   `decision`
-   `duplicate`
-   `relevanceScore`
-   `category`
-   `reliabilityStatus`
-   `reason`
-   `claimsToVerify` (JSON text)
-   `modelId`
-   `promptVersion`
-   `createdAt`

### `news_drafts`

-   `id`
-   `eventGroupId` (nullable)
-   `title`
-   `slug`
-   `excerpt`
-   `content`
-   `seoTitle`
-   `metaDescription`
-   `keywords` (JSON text)
-   `category`
-   `sourceAttribution`
-   `sourceUrls` (JSON text)
-   `status` (`pending_review`, `rejected`, `published`)
-   `rejectionReason`
-   `createdAt`
-   `updatedAt`
-   `reviewedBy`
-   `reviewedAt`

### `published_news`

-   `id`
-   `draftId` (unique)
-   `title`
-   `slug` (unique)
-   `excerpt`
-   `content`
-   `seoTitle`
-   `metaDescription`
-   `keywords` (JSON text)
-   `category`
-   `sourceAttribution`
-   `sourceUrls` (JSON text)
-   `publishedAt`
-   `publishedBy`

Store a final content snapshot in `published_news` so later draft edits
do not silently change an already published article.

### `job_logs`

-   `id`
-   `jobType`
-   `sourceId` (nullable)
-   `status`
-   `startedAt`
-   `finishedAt`
-   `itemsProcessed`
-   `errorMessage`
-   `metadata` (JSON text)

### `ai_usage_logs`

-   `id`
-   `provider`
-   `modelId`
-   `taskType`
-   `inputTokens`
-   `outputTokens`
-   `estimatedCost`
-   `createdAt`

Use appropriate indexes for: - canonical URL - normalized title hash -
status - category - published date - source ID - slug

Use UTC timestamps in storage and format them for the visitor's locale
in the UI.

------------------------------------------------------------------------


Additional schema requirements:
- Store official category keys/slugs and exact Bangla display labels
  through a normalized category table or validated shared registry.
- Store each category's enabled state and collection target (1 or 2)
  in a category settings table or equivalent configuration.
- Store source permission status and permission notes on `news_sources`.
- Store structured reasons when a category target is not met, such as
  `no_eligible_item`, `source_not_permitted`, `all_duplicates` or
  `collection_error`.


## 9. REST API requirements

Prefix all API routes with `/api`.

### Sources

-   `GET /api/sources`
-   `POST /api/sources`
-   `GET /api/sources/:id`
-   `PATCH /api/sources/:id`
-   `DELETE /api/sources/:id`
-   `POST /api/sources/:id/collect`

### Collection and analysis

-   `POST /api/collector/run`
-   `GET /api/collected-news`
-   `GET /api/collected-news/:id`
-   `POST /api/collected-news/:id/analyze`
-   `POST /api/analysis/run`

### Drafts

-   `GET /api/drafts`
-   `GET /api/drafts/:id`
-   `POST /api/drafts/:id/generate`
-   `PATCH /api/drafts/:id`
-   `POST /api/drafts/:id/reject`
-   `POST /api/drafts/:id/publish`

### Public news

-   `GET /api/public/news`
-   `GET /api/public/news/:slug`
-   `GET /api/public/categories`

### Monitoring

-   `GET /api/admin/overview`
-   `GET /api/admin/jobs`
-   `GET /api/admin/ai-usage`

Use pagination, filtering and predictable response shapes. Validate
request parameters and bodies with Zod. Return appropriate HTTP status
codes. Never expose stack traces, API keys, internal prompts or
sensitive configuration in public responses.

------------------------------------------------------------------------

## 10. AI Gateway integration

Create a centralized AI service. Agents must not create their own
independent provider clients.

Configuration: - `AI_GATEWAY_API_KEY` - `AI_MODEL` - `AI_PROVIDER` if
needed - `AI_MAX_RETRIES` - `AI_REQUEST_TIMEOUT_MS`

Use the currently documented Vercel AI Gateway integration and current
Nemotron free model identifier. Verify the model ID and availability
from Vercel's live model catalogue during implementation.

Requirements: - AI requests only from the API Worker. - Never put the
Gateway key in `NEXT_PUBLIC_*` variables or frontend code. - Set request
timeouts. - Handle 429, 5xx and timeout errors. - Use bounded retries
with exponential backoff. - Validate structured responses with Zod. -
Track token usage when provider metadata supplies it. - If usage
metadata is missing, record it as unknown; do not invent token counts. -
Store model ID and prompt version. - Keep prompts in version-controlled
files. - Add a provider/model switch without changing agent business
logic.

Free-tier note: - Free model availability, request limits, context
limits and terms can change. - Do not claim unlimited or permanent free
usage. - Treat the free model as suitable for a demo, not as a
guaranteed production SLA. - Do not send confidential or sensitive
material to a trial endpoint without reviewing its data terms.

------------------------------------------------------------------------

## 11. Cloudflare implementation requirements

### Workers

Use separate Workers for web and API if that gives a simpler and more
reliable Vinext deployment. The web Worker calls the API Worker using a
configured API base URL or a supported service binding.

### D1

-   Bind D1 to the API Worker.
-   Use Drizzle with the D1 binding.
-   Maintain schema migrations in version control.
-   Provide local development and remote migration commands.
-   Never use production D1 for destructive local experiments.

### Cron

Use a Cloudflare Cron Trigger for scheduled collection.

Suggested schedule: every 15 minutes.

Cron handler should: 1. Create a job record. 2. Select enabled sources
with approved permission status. 3. Collect feed items. 4. Insert new
items idempotently. 5. Record counts and failures. 6. Return quickly and
safely.

Do not rely on a long-running Worker request for an entire large
processing pipeline. For the demo, process a bounded batch per
invocation and persist progress in D1. If necessary, use
Cloudflare-supported queue/background mechanisms within free-tier
limits, but do not add them until needed.

### Secrets

Store API keys and session secrets using Cloudflare Worker secrets.
Provide `.dev.vars.example` with placeholder values only.

------------------------------------------------------------------------

## 12. Authentication and authorization

Implement a secure admin-only authentication flow.

-   No public registration for the demo.
-   Admin account provisioned through a secure seed/setup process.
-   Hash passwords using a suitable password hashing library compatible
    with Workers, or use a compatible authentication library.
-   Use secure, HttpOnly, SameSite cookies where supported.
-   Protect all admin API routes with middleware.
-   Protect publish, reject, source-management and manual-run endpoints.
-   Add CSRF protection where cookie-based authentication requires it.
-   Never trust role information supplied by the browser.
-   Validate authorization on the server for every sensitive operation.

Do not create an unauthenticated admin demo backdoor.

------------------------------------------------------------------------

## 13. Job orchestration and reliability

Use D1 job records to track work.

Suggested job states: - `queued` - `running` - `completed` - `partial` -
`failed`

Requirements: - Idempotent collector. - Prevent two concurrent runs for
the same source where practical. - Bounded batch processing. - Retry
transient feed and AI errors. - Do not retry permanent validation or
permission failures indefinitely. - Save error messages safe for admin
display. - Preserve processing state after Worker restarts. - Avoid
generating the same draft twice for one event group. - Provide a manual
retry action in the admin dashboard.

A failed source must not prevent other sources from being collected.

------------------------------------------------------------------------

## 14. Demo cost strategy

The demo should aim for zero AI inference charges while the selected
free model is available.

Cost-control requirements: 1. Use deterministic URL and title duplicate
checks before AI. 2. Send short permitted summaries, not unnecessarily
long content. 3. Do not run AI analysis repeatedly on unchanged items.
4. Generate one article per event group. 5. Avoid a second AI call for
simple schema validation. 6. Add admin controls for manual batch size.
7. Track model requests and token usage. 8. Add a configurable daily
request cap. 9. Pause AI generation after the configured cap is reached.
10. Make provider/model replaceable.

Cloudflare D1 and Workers free-tier quotas must be checked against
current official limits. Do not promise that all infrastructure will
remain free at any traffic level.

------------------------------------------------------------------------

## 15. Error states and user experience

The UI must clearly show: - Source fetch failed. - Feed URL invalid. -
Source permission not approved. - Duplicate detected. - AI rate limit
reached. - AI response invalid. - Draft generation failed. - Draft saved
successfully. - Publish failed. - Article published successfully.

Use clear human-readable messages. Do not show raw stack traces.

For AI failures, keep the collected story so it can be retried later.
Never lose the original source metadata because an AI request failed.

------------------------------------------------------------------------

## 16. Testing requirements

At minimum, test:

### Collector

-   Valid RSS feed.
-   Invalid feed.
-   Duplicate URL.
-   Duplicate title.
-   Missing publication date.
-   Source timeout.
-   Disabled source.
-   Source without permission.

### Analyzer

-   Relevant story.
-   Irrelevant story.
-   Duplicate story.
-   Similar but distinct story.
-   Single-source unverified claim.
-   Conflicting sources.
-   Malformed AI response.

### Writer

-   Valid article output.
-   Missing required fields.
-   Empty article.
-   Invalid category.
-   Missing source attribution.
-   AI timeout/rate limit.

### Bangla language and interface

- Generated headline and article body are Bangla.
- Excerpt and SEO metadata are Bangla.
- Proper nouns, URLs and necessary acronyms are preserved correctly.
- English-only generated paragraphs are flagged.
- Public navigation and article pages show Bangla labels.
- Admin dashboard, form validation, notifications and status labels
  show Bangla text.
- Bangla font rendering and line wrapping work on mobile and desktop.

### Publishing

-   Admin can publish an eligible draft.
-   Unauthenticated user cannot publish.
-   Non-admin cannot publish.
-   Repeated publish request is idempotent.
-   Draft cannot be published if validation fails.
-   Only published articles appear publicly.

### UI

-   Desktop and mobile layouts.
-   Loading, empty and error states.
-   Keyboard accessibility.
-   Form validation.
-   Admin navigation and review flow.

------------------------------------------------------------------------

## 17. Acceptance criteria

The demo is complete when all of the following work:

1.  Admin can add and enable an authorized RSS/API source.
2.  Collector can fetch and store new feed items.
3.  Duplicate items are not inserted repeatedly.
4.  Analyzer can classify a candidate and return structured output.
5.  Analyzer can flag duplicates, low relevance and uncertain claims.
6.  Accepted stories can be passed to the writer.
7.  Writer generates a Bangla article and SEO metadata.
8.  Zod validates the generated output.
9.  Valid content is saved as a draft.
10. Admin can inspect the source links and analysis.
11. Admin can edit or reject a draft.
12. Only admin can publish.
13. Published news appears on the public landing page.
14. Published news has a working detail page and unique slug.
15. Draft and rejected content never appears publicly.
16. AI usage and job history can be inspected.
17. A failed AI request does not lose the collected news.
18. The complete workflow can be demonstrated from collection to manual
    publishing.

Additional acceptance criteria:
- All frontend application code must live under `apps/web/src/`.
  Keep `app`, `components`, `lib` and styles inside that `src` folder.
- All 11 requested portals must exist as configurable source records;
  unverified feeds and permissions remain disabled/pending review.
- All 15 exact Bangla categories must be available in admin workflows.
- Each run must enforce the configured 1-or-2 new-draft maximum per
  category and report categories that could not meet the target.
- The system must never invent stories to fill a category quota.


------------------------------------------------------------------------

## 18. Instructions to the AI coding agent

Build this project incrementally. Do not attempt to generate the entire
repository in one unverified step.

### First inspect and plan

1.  Inspect the current repository and existing files.
2.  Identify whether the repository is empty or contains an existing
    app.
3.  Check current official Vinext, Cloudflare, Hono, Drizzle and Vercel
    AI Gateway documentation.
4.  Verify current package names, compatibility and deployment
    configuration.
5.  Present a concise implementation plan and any compatibility
    concerns.

### Then implement in phases

1.  Bun monorepo and package setup.
2.  Vinext frontend and Cloudflare configuration.
3.  Hono API Worker.
4.  D1 schema and Drizzle migrations.
5.  Admin authentication.
6.  News source management and collector.
7.  Rule-based duplicate detection.
8.  AI Gateway service and Analyzer.
9.  AI Writer and draft validation.
10. Admin review and publishing.
11. Public news landing page and article detail page.
12. Logs, usage tracking, tests and deployment documentation.

After each phase: - Run the relevant checks. - Fix errors before
proceeding. - Summarize files created and decisions made. - Do not claim
a feature works unless it has been tested. - Keep the application
runnable. - Update the README with exact Bun commands.

### Coding conventions

-   JavaScript ES Modules.
-   Use Bun, never pnpm.
-   Keep code modular and readable.
-   Use Zod for external input and AI output validation.
-   Use Drizzle for database access.
-   Keep AI prompts separate from route handlers.
-   Keep secrets server-side.
-   Do not hardcode production URLs or credentials.
-   Avoid unnecessary abstractions and dependencies.
-   Do not use mock data as if it were real news.
-   Clearly label seeded/demo content.
-   Do not invent publisher permissions or feed availability.

### Visual design must follow the design requirements in Section 7 exactly.

------------------------------------------------------------------------

## 19. Final product summary

**Product:** AI News Automation Platform

**Frontend:** Vinext + React + Tailwind CSS + shadcn/ui\
**Backend:** Hono.js + REST API\
**Database:** Cloudflare D1 + Drizzle ORM\
**Validation:** Zod\
**AI:** Vercel AI Gateway + currently available NVIDIA Nemotron free
model\
**Monorepo/package manager:** Bun workspaces\
**Deployment:** Cloudflare Workers\
**Collection:** Authorized RSS feeds / APIs\
**Workflow:** Collect → Pre-filter → Analyze → Write → Validate → Draft
→ Admin Review → Publish\
**Public website:** Minimal news landing page and article detail pages\
**Publishing control:** Admin only\
**Initial AI budget:** Target \$0 while free model access is available,
with usage limits and provider fallback.

**Build a simple, dependable editorial tool first. Prioritize
correctness, source traceability, admin control and a clean user
experience over complex autonomous-agent features.**


## Bangla-first acceptance criteria

The implementation is not complete unless all of the following are true:

1. The public news portal opens in Bangla by default.
2. Every user-facing admin dashboard screen is in Bangla.
3. AI-generated headlines, excerpts, article bodies and SEO metadata
   are in natural Bangla.
4. The exact 15 requested Bangla category labels are shown without
   accidental English translations.
5. A Bangla-compatible font is applied and tested across desktop and
   mobile layouts.
6. English-only AI output is flagged before it can become a publishable
   draft, while legitimate names, URLs and acronyms are allowed.
7. Internal code, API routes and database identifiers may remain English;
   they must not leak into user-facing UI labels.

------------------------------------------------------------------------

-------------------------------Next Step Section-----------------------------
# Task: Complete Project Audit, Fix Issues & Prepare for Deployment

You have already implemented the Bangla-first AI News Automation Platform using the approved project specification.

The following implementation checklist was reported as complete:

- Bun monorepo and workspace setup
- Vinext + React + Tailwind CSS + shadcn/ui frontend
- Hono.js API Worker
- Cloudflare D1 + Drizzle ORM schema and migrations
- Authentication and admin dashboard
- News source management
- News collection and deduplication
- AI Analyzer, Writer, and Validator
- Vercel AI Gateway integration
- Draft review, editing, approval, and publishing
- Public Bangla news pages
- Job logs and AI usage logs
- Tests, README, and deployment configuration

Previous checks reportedly passed:
- `bun test` — 13 tests passing
- Web production build
- API production build

## Your new responsibility

Do not rebuild the project from scratch. First inspect the existing implementation, identify missing or incomplete functionality, and make the necessary corrections.

### 1. Repository and architecture audit
- Inspect the entire project structure.
- Review all root and application-level package scripts.
- Verify Bun workspace configuration.
- Verify Vinext and Hono compatibility.
- Check import paths, environment variables, and Cloudflare configuration.
- Identify duplicated, unused, or incomplete code.
- Ensure JavaScript ES modules are used consistently. Do not migrate to TypeScript.
- Preserve the existing `src/` folder structure in the web application.

### 2. Database and migration audit
- Inspect all Drizzle schemas and migrations.
- Verify relationships, foreign keys, indexes, unique constraints, and status fields.
- Check database operations for race conditions and duplicate records.
- Ensure migration files are valid for Cloudflare D1.
- Verify that development and production database configurations are separated.
- Do not replace an existing database or delete data.

### 3. Authentication and security audit
- Verify secure admin authentication.
- Verify that unauthorized users cannot access admin APIs or dashboard pages.
- Verify server-side authorization for every sensitive operation.
- Protect publishing, source management, and job execution endpoints.
- Review cookie security, session expiration, password handling, and CSRF protection where applicable.
- Ensure secrets and API keys are never exposed in frontend bundles or committed files.
- Add rate limits or other appropriate protections to sensitive endpoints.

### 4. News collection and deduplication audit
Verify that:
- Sources can be enabled and disabled.
- Only verified and permitted sources are collected.
- Unsupported or unverified sources remain disabled.
- RSS/feed errors do not crash the complete collection job.
- Duplicate stories are identified using normalized URLs, titles, and other available metadata.
- Multiple reports about the same event can be grouped.
- Old stories are not repeatedly generated as new drafts.
- Collection limits and per-category quotas are enforced.
- Collection never bypasses paywalls, authentication, CAPTCHAs, or publisher restrictions.

### 5. AI workflow audit
Review the three AI stages:

**Analyzer**
- Detect duplicate or related stories.
- Determine category and relevance.
- Assess available source reliability.
- Identify claims that require verification.
- Avoid presenting unverified information as confirmed fact.

**Writer**
- Generate original, natural, professional Bangla news content.
- Generate Bangla headlines, excerpts, SEO titles, meta descriptions, and keywords.
- Preserve proper nouns, official names, URLs, and necessary acronyms.
- Never copy source articles verbatim.
- Do not invent facts, quotations, statistics, or sources.

**Validator**
- Validate structured AI responses using Zod.
- Check required fields and content quality.
- Detect empty, malformed, or English-only generated content.
- Allow legitimate English proper nouns and technical terms.
- Reject invalid drafts and record understandable error messages.

Use the configured Vercel AI Gateway integration. Keep model configuration centralized and configurable. Do not assume a model is free or available without checking its current availability.

### 6. Editorial workflow audit
Test the complete workflow:

1. Collect news.
2. Analyze collected stories.
3. Generate Bangla drafts.
4. Save drafts for admin review.
5. Edit a draft.
6. Reject a draft.
7. Approve and publish a draft.
8. Verify that published content appears publicly.
9. Verify that rejected and pending drafts never appear publicly.

**Critical rule:** AI must never publish news automatically. Only an authenticated and authorized admin can publish.

### 7. Bangla-first UI audit
Review every public and admin page.

- All user-facing content must be Bangla by default.
- Check navigation, buttons, forms, notifications, validation messages, status labels, empty states, and error messages.
- Ensure Bangla Unicode rendering and conjunct letters work correctly.
- Verify responsive layouts on desktop, tablet, and mobile.
- Ensure headlines and article content wrap correctly.
- Remove unintended English placeholders and untranslated labels.
- Preserve a clean editorial design without gradients, neon effects, glassmorphism, or excessive animations.

### 8. Testing and error handling
- Run the complete existing test suite.
- Add tests for missing critical functionality.
- Test authentication and authorization.
- Test duplicate detection.
- Test collection failures and partial source failures.
- Test AI timeout, malformed responses, and gateway errors.
- Test draft validation and publishing permissions.
- Test public pages with no published articles.
- Test database failure handling.

Do not simply report that tests pass. Verify that the tests actually cover the important workflows.

### 9. Deployment readiness
Review:
- `wrangler.jsonc`
- D1 database bindings
- Migration configuration
- Worker compatibility
- Cron configuration
- Environment variables
- Secrets
- Frontend and API deployment settings
- Production build scripts

Do not invent a D1 database ID or API key. Do not deploy anything or modify production resources without explicit authorization.

### 10. Final report

After completing the audit and fixes, provide a report with:

1. Overall project status.
2. Issues discovered.
3. Issues fixed.
4. Files created or modified.
5. Test results.
6. Build results.
7. Remaining security or technical risks.
8. Required environment variables and secrets.
9. Exact commands to create/configure the D1 database and apply migrations.
10. Exact commands to run the project locally.
11. Exact deployment commands.
12. Manual steps that still require my approval.

Use the actual package scripts and README instructions from this repository. Never invent commands.

## Important instructions
- Work directly in the existing repository.
- Preserve the existing architecture and UI.
- Do not unnecessarily rewrite working features.
- Do not remove existing data.
- Do not expose secrets.
- Do not deploy without permission.
- Fix actual issues rather than only describing them.
- If a requirement cannot be verified, explicitly mark it as NOT VERIFIED.

**Final objective:** Deliver a tested, secure, maintainable, Bangla-first AI News Automation Platform that is ready for local end-to-end testing and controlled Cloudflare deployment.




---------------------UI update------------
Update the Admin Overview UI in `apps/web/src/app/admin/page.jsx` (and any related action handler/component) with cleaner loading feedback and human-readable status messages instead of raw JSON:

1. Per-action loading state & text below the buttons:
   - Track which action is currently running (`collect` | `analyze` | `pipeline` | null).
   - Disable all 3 action buttons while any request is in flight.
   - Render a subtle status line directly below the action button group only while running:
     - `collect`: "সংগ্রহ করা হচ্ছে"
     - `analyze`: "বিশ্লেষণ করা হচ্ছে"
     - `pipeline`: "প্রক্রিয়া চালানো হচ্ছে"

2. Replace raw JSON output with a clean success/error message:
   - Remove any `<pre>` / `JSON.stringify` result dump for these 3 actions.
   - Show a single dismissible banner/alert (success or error style) with concise Bangla text:
     - On error: show a clean error message (e.g., `res.error || res.message || "কাজটি সম্পন্ন করা যায়নি।"`).
     - On success: summarize counts briefly without dumping raw JSON (e.g., collected count, analyzed count, drafts created if present; fallback to a short Bangla confirmation message).

3. Keep existing behavior intact:
   - Refresh overview counts and recent activity after completion.
   - Match the existing clean, mobile-first Bangla Admin Panel styling and preserve TypeScript/JS conventions without exposing any secrets.
   - Run `bun run --cwd apps/web build` and report modified files.


   --------------------------New Update Section--------------------
   Fix the public news fetching, article detail navigation, and admin sidebar scroll behavior in this Bangla News Automation Platform without changing any existing admin features, editorial workflows, API contracts, or DB schemas:

1. Public Landing Page (`/`) & Detail Page (`/news/[slug]`) — Direct Fetch + Response Normalization:
   - Normalize API responses in a shared helper so both `{ items }` / `{ item }` AND `{ ok: true, data: { items } }` / `{ ok: true, data: { item } }` work seamlessly.
   - Ensure `/` and `/news/[slug]` reliably load published news from the public API (`GET /api/public/news` and `GET /api/public/news/:slug`):
     - Perform a client-side fetch (with `cache: 'no-store'` / fresh query) on mount/slug change so live published items appear immediately even if SSR/edge cache is stale or wrapped.
     - Keep clean Bangla loading, empty, and error states (with a subtle retry action on fetch error; remove any redundant "প্রচ্ছদে ফিরুন" button from the `/` empty state).
   - Polish `/` with a clean white editorial newspaper layout (`bg-white`, centered container, single-line horizontal-scroll category bar with `সব` + categories, balanced two-column lead/latest grid, and clean `বিভাগ অনুযায়ী` sections without nested double-card clutter or fabricated image placeholders).

2. Admin Published News -> Show Button:
   - In the Admin Published News view, ensure the "Show" action links/navigates directly to `/news/${item.slug}` (opening in the same tab or expected navigation without breaking auth/session cookies).
   - Do NOT alter any existing admin CRUD, publish, review, draft, collect, analyze, or settings features.

3. Admin Sidebar Static / Non-Scrolling with Responsiveness:
   - Update the Admin layout/shell so the sidebar stays fixed/static while scrolling:
     - On desktop (`lg:` / `md:`): `h-screen overflow-hidden` outer shell, fixed/sticky `w-64 shrink-0` sidebar, and `flex-1 overflow-y-auto` main content area so only the content scrolls.
     - On mobile: responsive drawer/toggle behavior preserved, with the drawer panel itself scrollable if needed while keeping existing navigation items intact.

4. Verification:
   - Verify `ok()` envelope handling in `apps/api/src/utils/http.js` if needed (without breaking existing tests).
   - Run `bun test` and `bun run --cwd apps/web build`.
   - Report all modified files, any API envelope/URL mismatch found, and build/test results.