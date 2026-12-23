import { SiteHeader } from '../../../components/site-header';
import { SiteFooter } from '../../../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';
import { extractList, getPublicApiBase } from '../../../lib/public-news';

const API_BASE = getPublicApiBase();

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || 'সংবাদ';

async function getCategoryNews(slug) {
  try {
    const res = await fetch(`${API_BASE}/public/category/${encodeURIComponent(slug)}/news?limit=30`, { cache: 'no-store' });
    if (!res.ok) return { items: [], error: true };
    const data = await res.json();
    return { items: extractList(data), error: false };
  } catch { return { items: [], error: true }; }
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const [category, news] = await Promise.all([
    Promise.resolve(OFFICIAL_CATEGORIES.find((c) => c.slug === slug)),
    getCategoryNews(slug)
  ]);

  if (!category) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-stone-50 text-stone-900 flex flex-col">
        <SiteHeader />
        <main className="container-shell flex-1 py-12 sm:py-16 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl">বিভাগ পাওয়া যায়নি</h1>
          <p className="muted mt-2">এই বিভাগটি খুঁজে পাওয়া যায়নি।</p>
          <a className="btn mt-4" href="/">প্রচ্ছদে ফিরুন</a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (news.error) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-stone-50 text-stone-900 flex flex-col">
        <SiteHeader />
        <main className="container-shell flex-1 py-12 sm:py-16 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl">সংবাদ লোড করা যায়নি</h1>
          <p className="muted mt-2">সার্ভার সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পর আবার চেষ্টা করুন।</p>
          <a className="btn mt-4" href="/">প্রচ্ছদে ফিরুন</a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-stone-50 text-stone-900 flex flex-col">
      <SiteHeader />
      <main className="container-shell min-w-0 flex-1 py-6 sm:py-8 stack">
        <div className="min-w-0">
          <a href="/" className="text-sm" style={{ color: '#0f5f6a' }}>← প্রচ্ছদ</a>
          <p className="muted text-sm mt-3">বিভাগ</p>
          <h1 className="mt-1 text-2xl font-bold break-words sm:text-3xl">{category.label}</h1>
        </div>
        {news.items.length === 0 ? (
          <div className="card p-6 sm:p-8 text-center muted">এই বিভাগে এখনো কোনো প্রকাশিত সংবাদ নেই।</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
            {news.items.map((item) => (
              <a key={item.id} href={`/news/${item.slug}`} className="card block min-w-0 p-4 sm:p-5">
                {item.imageUrl && (
                  <span className="relative block aspect-video overflow-hidden rounded-lg mb-3">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        onError={(e) => { const t = e.target; if (t instanceof HTMLImageElement) t.style.display = 'none'; }}
                      />
                  </span>
                )}
                <p className="muted text-xs">{formatDateBn(item.publishedAt)}</p>
                <h2 className="font-bold mt-2 text-lg leading-snug">{item.title}</h2>
                <p className="mt-2 text-sm muted">{item.excerpt}</p>
                {item.sourceAttribution && <p className="mt-3 text-xs muted">সূত্র: {item.sourceAttribution}</p>}
              </a>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
