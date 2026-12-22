import { SiteHeader } from '../../../components/site-header';
import { SiteFooter } from '../../../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8787/api';

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || 'সংবাদ';

async function getCategoryNews(key) {
  try {
    const res = await fetch(`${API_BASE}/public/news?category=${encodeURIComponent(key)}&limit=30`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return data.items || [];
  } catch { return []; }
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const category = OFFICIAL_CATEGORIES.find((c) => c.slug === slug);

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

  const items = await getCategoryNews(category.key);

  return (
    <div>
      <SiteHeader />
      <main className="container-shell py-8 stack">
        <div>
          <a href="/" className="text-sm" style={{ color: '#0f5f6a' }}>← প্রচ্ছদ</a>
          <p className="muted text-sm mt-3">বিভাগ</p>
          <h1 className="text-3xl font-bold mt-1">{category.label}</h1>
        </div>
        {items.length === 0 ? (
          <div className="card p-8 text-center muted">এই বিভাগে এখনো কোনো প্রকাশিত সংবাদ নেই।</div>
        ) : (
          <div className="grid-3">
            {items.map((item) => (
              <a key={item.id} href={`/news/${item.slug}`} className="card p-5 block">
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