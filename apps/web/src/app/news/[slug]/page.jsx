import { SiteHeader } from '../../../components/site-header';
import { SiteFooter } from '../../../components/site-footer';
import { OFFICIAL_CATEGORIES, formatDateBn } from '@news-ai/shared';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8787/api';

const labelFor = (key) => OFFICIAL_CATEGORIES.find((c) => c.key === key)?.label || 'সংবাদ';

async function getArticle(slug) {
  try {
    const res = await fetch(`${API_BASE}/public/news/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function getRelated(category, slug) {
  try {
    const res = await fetch(`${API_BASE}/public/news?category=${encodeURIComponent(category)}&limit=8`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.items || []).filter((n) => n.slug !== slug).slice(0, 3);
  } catch { return []; }
}

export default async function ArticlePage({ params }) {
  const { slug } = await params;
  const data = await getArticle(slug);
  const article = data?.item;
  const related = article ? await getRelated(article.category, slug) : [];

  return (
    <div>
      <SiteHeader />
      <main className="container-shell py-8 stack">
        {!article ? (
          <div className="card p-10 text-center">
            <h1 className="text-2xl font-bold">সংবাদটি পাওয়া যায়নি</h1>
            <p className="muted mt-2">আপনি যে সংবাদটি খুঁজছেন তা প্রকাশিত নেই বা সরানো হয়েছে।</p>
            <a className="btn mt-4" href="/">প্রচ্ছদে ফিরুন</a>
          </div>
        ) : (
          <>
            <article className="card p-6 md:p-8 max-w-4xl">
              <span className="badge">{labelFor(article.category)}</span>
              <h1 className="text-3xl font-bold mt-3 leading-tight">{article.title}</h1>
              <div className="row text-sm muted mt-3">
                <span>প্রকাশ: {formatDateBn(article.publishedAt)}</span>
                <span>•</span>
                <span>{article.sourceAttribution || 'সূত্র: সংযুক্ত সূত্রসমূহ'}</span>
              </div>
              <p className="mt-6 text-lg text-stone-700">{article.excerpt}</p>
              <div className="mt-6 stack" style={{ gap: '1rem' }}>
                {String(article.content || '').split(/\n+/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
              </div>
              {Array.isArray(article.sourceUrls) && article.sourceUrls.length > 0 && (
                <div className="mt-8 border-t pt-4">
                  <h2 className="font-bold mb-2">সূত্র লিংক</h2>
                  <ul className="stack text-sm" style={{ gap: '.4rem' }}>
                    {article.sourceUrls.map((u) => <li key={u}><a href={u} target="_blank" rel="noreferrer" style={{ color: '#0f5f6a', textDecoration: 'underline' }}>{u}</a></li>)}
                  </ul>
                </div>
              )}
            </article>

            {related.length > 0 && (
              <section className="card p-6">
                <h2 className="text-xl font-bold mb-4">সম্পর্কিত সংবাদ</h2>
                <div className="grid-3">
                  {related.map((n) => (
                    <a key={n.id} href={`/news/${n.slug}`} className="block">
                      <span className="badge">{labelFor(n.category)}</span>
                      <p className="font-bold mt-2">{n.title}</p>
                      <p className="text-xs muted mt-2">{formatDateBn(n.publishedAt)}</p>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}