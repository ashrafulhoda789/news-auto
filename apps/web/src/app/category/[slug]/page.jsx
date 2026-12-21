import { SiteHeader } from '../../../components/site-header';
import { SiteFooter } from '../../../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8787/api';

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const category = OFFICIAL_CATEGORIES.find((c) => c.slug === slug);
  let items = [];
  try {
    const res = await fetch(`${API_BASE}/public/news?category=${encodeURIComponent(category?.key || '')}&limit=30`, { cache: 'no-store' });
    if (res.ok) { const data = await res.json(); items = data.items || []; }
  } catch {}

  return (
    <div>
      <SiteHeader />
      <main className="container-shell py-8 stack">
        <div>
          <p className="muted text-sm">বিভাগ</p>
          <h1 className="text-3xl font-bold mt-1">{category?.label || 'বিভাগ'}</h1>
        </div>
        {items.length === 0 ? (
          <div className="card p-8 text-center muted">এই বিভাগে এখনো কোনো প্রকাশিত সংবাদ নেই।</div>
        ) : (
          <div className="grid-3">
            {items.map((item) => (
              <a key={item.id} href={`/news/${item.slug}`} className="card p-5 block">
                <h2 className="font-semibold">{item.title}</h2>
                <p className="muted text-sm mt-2">{item.excerpt}</p>
                <p className="text-xs muted mt-3">{formatDateBn(item.publishedAt)}</p>
              </a>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
