'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { SiteHeader } from '../../../components/site-header';
import { SiteFooter } from '../../../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';

const API_BASE = 'https://news-ai-api.asrafulhoda789.workers.dev/api';

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || 'সংবাদ';

function extractItem(payload) {
  if (payload?.item && typeof payload.item === 'object') return payload.item;
  if (payload?.data?.item && typeof payload.data.item === 'object') return payload.data.item;
  return null;
}

function extractItems(payload) {
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  return [];
}

export default function ArticlePage() {
  const params = useParams();
  const slug = typeof params?.slug === 'string' ? params.slug : Array.isArray(params?.slug) ? params.slug[0] : '';

  const [article, setArticle] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function loadArticle() {
      setLoading(true);
      setNotFound(false);
      setErrorMsg('');

      try {
        const res = await fetch(`${API_BASE}/public/news/${encodeURIComponent(slug)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });

        if (res.status === 404) {
          if (!active) return;
          setArticle(null);
          setRelated([]);
          setNotFound(true);
          return;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const json = await res.json();
        const item = extractItem(json);

        if (!active) return;

        if (!item) {
          setArticle(null);
          setRelated([]);
          setNotFound(true);
          return;
        }

        setArticle(item);

        if (item.category) {
          try {
            const relRes = await fetch(
              `${API_BASE}/public/news?category=${encodeURIComponent(item.category)}&limit=8`,
              { cache: 'no-store', signal: controller.signal }
            );
            if (relRes.ok) {
              const relJson = await relRes.json();
              const list = extractItems(relJson)
                .filter((n) => n.slug !== item.slug)
                .slice(0, 3);
              if (active) setRelated(list);
            }
          } catch {
            if (active) setRelated([]);
          }
        }
      } catch (err) {
        if (!active || err?.name === 'AbortError') return;
        setErrorMsg('সংবাদটি লোড করা যায়নি। API বা নেটওয়ার্ক সংযোগ যাচাই করুন।');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadArticle();
    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, reloadTick]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-900">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {loading && (
          <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 md:p-8">
            <div className="h-6 w-24 animate-pulse rounded-full bg-neutral-100" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-neutral-100" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100" />
            <div className="mt-6 space-y-3">
              <div className="h-4 w-full animate-pulse rounded bg-neutral-100" />
              <div className="h-4 w-full animate-pulse rounded bg-neutral-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-neutral-100" />
            </div>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="rounded-xl border border-neutral-200 bg-white px-6 py-12 text-center">
            <h1 className="text-2xl font-bold text-neutral-900">{errorMsg}</h1>
            <p className="mt-2 text-sm text-neutral-500">
              কিছুক্ষণ পর আবার চেষ্টা করুন অথবা প্রচ্ছদে ফিরে যান।
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                আবার চেষ্টা করুন
              </button>
              <a
                href="/"
                className="rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                প্রচ্ছদে ফিরুন
              </a>
            </div>
          </div>
        )}

        {!loading && !errorMsg && (notFound || !article) && (
          <div className="rounded-xl border border-neutral-200 bg-white px-6 py-12 text-center">
            <h1 className="text-2xl font-bold text-neutral-900">সংবাদটি পাওয়া যায়নি</h1>
            <p className="mt-2 text-sm text-neutral-600">
              আপনি যে সংবাদটি খুঁজছেন তা প্রকাশিত নেই বা সরানো হয়েছে।
            </p>
            <a
              href="/"
              className="mt-5 inline-block rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              প্রচ্ছদে ফিরুন
            </a>
          </div>
        )}

        {!loading && !errorMsg && article && (
          <div className="space-y-8">
            <article className="rounded-xl border border-neutral-200 bg-white p-6 md:p-8">
              <span className="inline-flex w-fit rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">
                {labelFor(article.category)}
              </span>

              {article.imageUrl && (
                <span className="relative block aspect-video overflow-hidden rounded-xl mb-4">
                    <img
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-full object-cover"
                      onError={(e) => { const t = e.target; if (t instanceof HTMLImageElement) t.style.display = 'none'; }}
                    />
                </span>
              )}

              <h1 className="mt-3 text-2xl font-bold leading-snug text-neutral-900 sm:text-3xl">
                {article.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-neutral-500">
                <span>প্রকাশ: {formatDateBn(article.publishedAt)}</span>
                <span>•</span>
                <span>{article.sourceAttribution || 'সূত্র: সংযুক্ত সূত্রসমূহ'}</span>
              </div>

              {article.excerpt && (
                <p className="mt-6 border-l-2 border-neutral-300 pl-4 text-base leading-relaxed text-neutral-700 sm:text-lg">
                  {article.excerpt}
                </p>
              )}

              <div className="mt-6 space-y-4 text-base leading-relaxed text-neutral-800">
                {String(article.content || '')
                  .split(/\n+/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
              </div>

              {Array.isArray(article.sourceUrls) && article.sourceUrls.length > 0 && (
                <div className="mt-8 border-t border-neutral-200 pt-5">
                  <h2 className="mb-2 text-sm font-bold text-neutral-900">সূত্র লিংক</h2>
                  <ul className="space-y-1.5 text-sm">
                    {article.sourceUrls.map((u) => (
                      <li key={u}>
                        <a
                          href={u}
                          target="_blank"
                          rel="noreferrer"
                          className="break-all text-[#0f5f6a] underline hover:text-neutral-900"
                        >
                          {u}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>

            {related.length > 0 && (
              <section className="rounded-xl border border-neutral-200 bg-white p-6">
                <h2 className="mb-4 text-lg font-bold text-neutral-900">সম্পর্কিত সংবাদ</h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {related.map((n) => (
                    <a
                      key={n.id ?? n.slug}
                      href={`/news/${n.slug}`}
                      className="rounded-lg border border-neutral-200 p-4 transition hover:border-neutral-400"
                    >
                      {n.imageUrl && (
                        <span className="relative block aspect-video overflow-hidden rounded-lg mb-3">
                          <img
                            src={n.imageUrl}
                            alt={n.title}
                            className="w-full h-full object-cover"
                            onError={(e) => { const t = e.target; if (t instanceof HTMLImageElement) t.style.display = 'none'; }}
                          />
                        </span>
                      )}
                      <span className="inline-flex rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700">
                        {labelFor(n.category)}
                      </span>
                      <p className="mt-2 text-sm font-bold leading-snug text-neutral-900">
                        {n.title}
                      </p>
                      <p className="mt-2 text-xs text-neutral-500">
                        {formatDateBn(n.publishedAt)}
                      </p>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}