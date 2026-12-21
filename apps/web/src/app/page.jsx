import { SiteHeader } from '../components/site-header';
import { SiteFooter } from '../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8787/api';

async function getNews() {
  try {
    const res = await fetch(`${API_BASE}/public/news?limit=12`, { cache: 'no-store' });
    if (!res.ok) return { items: [] };
    return await res.json();
  } catch {
    return { items: [] };
  }
}

export default async function HomePage() {
  const data = await getNews();
  const items = data.items || [];
  const [featured, ...rest] = items;

  return (
    <div>
      <SiteHeader />
      <main className="container-shell py-8 stack">
        <section className="card p-6">
          <p className="text-sm muted" style={{ color: '#0f5f6a', fontWeight: 700 }}>সর্বশেষ প্রকাশিত সংবাদ</p>
          <h1 className="text-3xl font-bold mt-2">বিশ্বস্ত সূত্রভিত্তিক বাংলা সংবাদ</h1>
          <p className="muted mt-2 max-w-3xl">সংগৃহীত তথ্য এআই দিয়ে বিশ্লেষণ ও খসড়া করা হয়, কিন্তু প্রকাশের আগে প্রতিটি সংবাদ একজন সম্পাদক যাচাই ও অনুমোদন করেন।</p>
        </section>

        {featured ? (
          <section className="grid-2">
            <a href={`/news/${featured.slug}`} className="card p-6 block">
              <span className="badge">{OFFICIAL_CATEGORIES.find(c=>c.key===featured.category)?.label || 'সংবাদ'}</span>
              <h2 className="text-2xl font-bold mt-3">{featured.title}</h2>
              <p className="muted mt-3">{featured.excerpt}</p>
              <p className="text-sm muted mt-4">{formatDateBn(featured.publishedAt)}</p>
            </a>
            <div className="card p-6">
              <h3 className="font-bold text-lg mb-4">আরও সংবাদ</h3>
              <div className="stack">
                {rest.slice(0,5).map((item) => (
                  <a key={item.id} href={`/news/${item.slug}`} className="block border-b pb-3">
                    <p className="font-semibold">{item.title}</p>
                    <p className="text-sm muted mt-1">{formatDateBn(item.publishedAt)}</p>
                  </a>
                ))}
                {rest.length === 0 && <p className="muted">এখনও পর্যাপ্ত সংবাদ প্রকাশিত হয়নি।</p>}
              </div>
            </div>
          </section>
        ) : (
          <section className="card p-10 text-center">
            <h2 className="text-xl font-bold">এখনও কোনো সংবাদ প্রকাশিত হয়নি</h2>
            <p className="muted mt-2">সম্পাদক অনুমোদনের পর প্রকাশিত সংবাদ এখানে দেখা যাবে।</p>
          </section>
        )}

        <section>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.75rem' }}>
            <h2 className="text-xl font-bold">সর্বশেষ সংবাদ</h2>
          </div>
          <div className="grid-3">
            {items.map((item) => (
              <a key={item.id} href={`/news/${item.slug}`} className="card p-5 block">
                <span className="badge">{OFFICIAL_CATEGORIES.find(c=>c.key===item.category)?.label || 'সংবাদ'}</span>
                <h3 className="font-semibold mt-3">{item.title}</h3>
                <p className="muted text-sm mt-2">{item.excerpt}</p>
                <p className="text-xs muted mt-3">{formatDateBn(item.publishedAt)}</p>
              </a>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
