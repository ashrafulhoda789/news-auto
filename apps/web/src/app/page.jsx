import { SiteHeader } from '../components/site-header';
import { SiteFooter } from '../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn, toBanglaDigits } from '@news-ai/shared';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? 'http://127.0.0.1:8787/api'
    : 'https://news-ai-api.asrafulhoda789.workers.dev/api');

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || 'সংবাদ';
const slugFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.slug || key;

async function getNews() {
  try {
    const res = await fetch(`${API_BASE}/public/news?limit=30`, { cache: 'no-store' });
    if (!res.ok) return { items: [], error: true };
    const json = await res.json();
    const items = Array.isArray(json?.items)
      ? json.items
      : Array.isArray(json?.data?.items)
        ? json.data.items
        : [];
    return { items, error: false };
  } catch {
    return { items: [], error: true };
  }
}

export default async function HomePage() {
  const { items, error } = await getNews();
  const [featured, ...rest] = items;
  const latest = rest.slice(0, 4);
  const sectionItems = rest.slice(4);

  const order = [];
  const grouped = new Map();
  for (const item of sectionItems) {
    if (!grouped.has(item.category)) {
      grouped.set(item.category, []);
      order.push(item.category);
    }
    grouped.get(item.category).push(item);
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {!featured ? (
          <div className="rounded-xl border border-neutral-200 bg-white px-6 py-14 text-center">
            <h2 className="text-2xl font-bold tracking-tight">
              {error ? 'সংবাদ লোড করা যায়নি' : 'এখনো কোনো প্রকাশিত সংবাদ নেই'}
            </h2>
            <p className="mt-2 text-sm text-neutral-600">
              {error
                ? 'সার্ভার সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
                : 'সম্পাদক খসড়া অনুমোদন করলে এখানে দেখা যাবে।'}
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <a
                href={`/news/${featured.slug}`}
                className="group flex flex-col rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-300 lg:col-span-7"
              >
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

              <aside className="flex h-full flex-col rounded-xl border border-neutral-200 bg-white p-6 lg:col-span-5">
                <div className="mb-4 flex items-center justify-between border-b border-neutral-200 pb-3">
                  <h3 className="text-base font-bold text-neutral-900">সর্বশেষ</h3>
                </div>
                <div className="divide-y divide-neutral-100">
                  {latest.map((item) => (
                    <a
                      key={item.id}
                      href={`/news/${item.slug}`}
                      className="group block py-3 first:pt-0 last:pb-0"
                    >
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

            {sectionItems.length > 0 && (
              <section className="space-y-5 border-t border-neutral-200 pt-8">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-neutral-900">বিভাগ অনুযায়ী</h3>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {order.map((key) => {
                    const list = grouped.get(key) || [];
                    return (
                      <div
                        key={key}
                        className="flex flex-col rounded-xl border border-neutral-200 bg-white p-5"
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
                                className="line-clamp-2 text-neutral-800 hover:underline"
                              >
                                {item.title}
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
                    );
                  })}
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