import { SiteHeader } from '../../../components/site-header';
import { SiteFooter } from '../../../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.NEXT_PUBLIC_API_BASE_URL ||
  (import.meta.env.DEV
    ? 'http://127.0.0.1:8787/api'
    : 'https://news-ai-api.asrafulhoda789.workers.dev/api');

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || 'সংবাদ';

async function getCategoryNews(slug) {
  try {
    const res = await fetch(`${API_BASE}/public/category/${encodeURIComponent(slug)}/news?limit=30`, { cache: 'no-store' });
    if (!res.ok) return { items: [], error: true };
    const data = await res.json();
    return { items: Array.isArray(data?.items) ? data.items : [], error: false };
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
      <div>
        <SiteHeader />
        <main className="container-shell py-16 text-center">
          <h1 className="text-2xl font-bold">বিভাগ পাওয়া যায়নি</h1>
          <p className="muted mt-2">এই বিভাগটি খুঁজে পাওয়া যায়নি।</p>
          <a className="btn mt-4" href="/">প্রচ্ছদে ফিরুন</a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (news.error) {
    return (
      <div>
        <SiteHeader />
        <main className="container-shell py-16 text-center">
          <h1 className="text-2xl font-bold">সংবাদ লোড করা যায়নি</h1>
          <p className="muted mt-2">সার্ভার সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পর আবার চেষ্টা করুন।</p>
          <a className="btn mt-4" href="/">প্রচ্ছদে ফিরুন</a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div>
      <SiteHeader />
      <main className="container-shell py-8 stack">
        <div>
          <a href="/" className="text-sm" style={{ color: '#0f5f6a' }}>← প্রচ্ছদ</a>
          <p className="muted text-sm mt-3">বিভাগ</p>
          <h1 className="text-3xl font-bold mt-1">{category.label}</h1>
        </div>
        {news.items.length === 0 ? (
          <div className="card p-8 text-center muted">এই বিভাগে এখনো কোনো প্রকাশিত সংবাদ নেই।</div>
        ) : (
          <div className="grid-3">
            {news.items.map((item) => (
              <a key={item.id} href={`/news/${item.slug}`} className="card p-5 block">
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
                <span className="badge">{category.label}</span>
                <h2 className="font-semibold mt-3">{item.title}</h2>
                <p className="muted text-sm mt-2">{item.excerpt}</p>
                <p className="text-xs muted mt-3">
                  {formatDateBn(item.publishedAt)}
                  {item.sourceAttribution ? ` • ${item.sourceAttribution}` : ''}
                </p>
              </a>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}