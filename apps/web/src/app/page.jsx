'use client';

import { useEffect, useMemo, useState } from 'react';
import { SiteHeader } from '../components/site-header';
import { SiteFooter } from '../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn, toBanglaDigits } from '@news-ai/shared';
import { extractList, getPublicApiBase } from '../lib/public-news';

const PUBLIC_NEWS_URL = `${getPublicApiBase()}/public/news?limit=30`;

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || key || 'সংবাদ';
const slugFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.slug || key;



export default function HomePage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadNews() {
      setLoading(true);
      setErrorMsg('');

      try {
        const res = await fetch(PUBLIC_NEWS_URL, {
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const json = await res.json();
        if (!active) return;
        setItems(extractList(json));
      } catch (err) {
        if (!active || err?.name === 'AbortError') return;
        setErrorMsg('সংবাদ লোড করা যায়নি। API বা নেটওয়ার্ক সংযোগ যাচাই করুন।');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadNews();
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadTick]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'all') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [items, selectedCategory]);

  const [featured, ...rest] = filteredItems;
  const latest = rest.slice(0, 4);
  const sectionItems = rest.slice(4);

  const groupedSections = useMemo(() => {
    const order = [];
    const grouped = new Map();

    for (const item of sectionItems) {
      const key = item.category || 'general';
      if (!grouped.has(key)) {
        grouped.set(key, []);
        order.push(key);
      }
      grouped.get(key).push(item);
    }

    return order.map((key) => ({ key, list: grouped.get(key) || [] }));
  }, [sectionItems]);

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col overflow-x-hidden">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Category Filter Bar */}
        <div className="mb-6 flex items-center gap-2 overflow-x-auto border-b border-neutral-200 pb-3 [-webkit-overflow-scrolling:touch]">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              selectedCategory === 'all'
                ? 'bg-neutral-900 text-white'
                : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100'
            }`}
          >
            সব ({toBanglaDigits(String(items.length))})
          </button>

          {OFFICIAL_CATEGORIES.map((cat) => {
            const activeTab = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  activeTab
                    ? 'bg-neutral-900 text-white'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-neutral-50 lg:col-span-7" />
            <div className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-neutral-50 lg:col-span-5" />
          </div>
        )}

        {/* Error State */}
        {!loading && errorMsg && (
          <div className="rounded-xl border border-neutral-200 bg-white px-6 py-12 text-center">
            <h2 className="text-xl font-bold text-neutral-900">{errorMsg}</h2>
            <p className="mt-2 text-sm text-neutral-500">
            </p>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="mt-5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !errorMsg && !featured && (
          <div className="rounded-xl border border-neutral-200 bg-white px-6 py-12 text-center">
            <h2 className="text-xl font-bold text-neutral-900">
              {selectedCategory === 'all'
                ? 'এখনো কোনো প্রকাশিত সংবাদ নেই'
                : 'এই বিভাগে এখনো কোনো প্রকাশিত সংবাদ নেই'}
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              সম্পাদক খসড়া অনুমোদন করলে এখানে দেখা যাবে।
            </p>
          </div>
        )}

        {/* Content */}
        {!loading && !errorMsg && featured && (
          <div className="space-y-10">
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <a
                href={`/news/${featured.slug}`}
                className="group flex min-w-0 flex-col rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-neutral-300 sm:p-6 lg:col-span-7"
              >
                {featured.imageUrl && (
                  <span className="relative block aspect-video overflow-hidden rounded-lg mb-4">
                    <img
                      src={featured.imageUrl}
                      alt={featured.title}
                      className="w-full h-full object-cover"
                      onError={(e) => { const t = e.target; if (t instanceof HTMLImageElement) t.style.display = 'none'; }}
                    />
                  </span>
                )}
                <span className="inline-flex w-fit rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">
                  {labelFor(featured.category)}
                </span>
                <h2 className="mt-4 text-2xl font-bold leading-snug text-neutral-900 group-hover:underline sm:text-3xl">
                  {featured.title}
                </h2>
                {featured.excerpt && (
                  <p className="mt-3 text-sm leading-relaxed text-neutral-600 sm:text-base">
                    {featured.excerpt}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-6 text-xs text-neutral-500">
                  <span>{formatDateBn(featured.publishedAt)}</span>
                  {featured.sourceAttribution && (
                    <>
                      <span>•</span>
                      <span>{featured.sourceAttribution}</span>
                    </>
                  )}
                </div>
              </a>

              <aside className="flex h-full min-w-0 flex-col rounded-xl border border-neutral-200 bg-white p-4 sm:p-6 lg:col-span-5">
                <h3 className="mb-4 border-b border-neutral-200 pb-3 text-base font-bold text-neutral-900">
                  সর্বশেষ
                </h3>
                <div className="divide-y divide-neutral-100">
                  {latest.map((item) => (
                    <a
                      key={item.id}
                      href={`/news/${item.slug}`}
                      className="group block py-3 first:pt-0 last:pb-0"
                    >
                      {item.imageUrl && (
                        <span className="relative block aspect-video overflow-hidden rounded-lg mb-2">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                            onError={(e) => { const t = e.target; if (t instanceof HTMLImageElement) t.style.display = 'none'; }}
                          />
                        </span>
                      )}
                      <p className="text-sm font-semibold leading-snug text-neutral-900 group-hover:underline">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {formatDateBn(item.publishedAt)}
                        {item.sourceAttribution ? ` • ${item.sourceAttribution}` : ''}
                      </p>
                    </a>
                  ))}
                  {latest.length === 0 && (
                    <p className="py-4 text-sm text-neutral-500">এর বেশি প্রকাশিত সংবাদ নেই।</p>
                  )}
                </div>
              </aside>
            </section>

            {groupedSections.length > 0 && (
              <section className="space-y-5 border-t border-neutral-200 pt-8">
                <h3 className="text-lg font-bold text-neutral-900">বিভাগ অনুযায়ী</h3>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {groupedSections.map(({ key, list }) => (
                    <div
                      key={key}
                      className="flex min-w-0 flex-col rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
                    >
                      <a
                        href={`/category/${slugFor(key)}`}
                        className="border-b border-neutral-200 pb-2 text-sm font-bold text-[#0f5f6a] hover:underline"
                      >
                        {labelFor(key)}
                      </a>
                      <ul className="mt-3 space-y-2.5 text-sm">
                          {list.slice(0, 3).map((item) => (
                            <li key={item.id}>
                              <a
                                href={`/news/${item.slug}`}
                                className="flex items-start gap-3 text-neutral-800 hover:underline"
                              >
                                {item.imageUrl && (
                                  <span className="relative block shrink-0 overflow-hidden rounded-lg">
                                    <img
                                      src={item.imageUrl}
                                      alt={item.title}
                                      className="h-14 w-20 object-cover sm:h-16 sm:w-24"
                                      onError={(e) => { const t = e.target; if (t instanceof HTMLImageElement) t.style.display = 'none'; }}
                                    />
                                  </span>
                                )}
                                <p className="min-w-0 leading-snug line-clamp-2 break-words">{item.title}</p>
                              </a>
                            </li>
                          ))}
                      </ul>
                      {list.length > 3 && (
                        <a
                          href={`/category/${slugFor(key)}`}
                          className="mt-auto pt-4 text-xs font-medium text-[#0f5f6a] hover:underline"
                        >
                          সব দেখুন ({toBanglaDigits(String(list.length))})
                        </a>
                      )}
                    </div>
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
