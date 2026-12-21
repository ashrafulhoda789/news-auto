import { OFFICIAL_CATEGORIES } from '@news-ai/shared';

export function SiteHeader() {
  return (
    <header className="border-b bg-white">
      <div className="container-shell py-4">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <a href="/" className="text-2xl font-bold" style={{ color: '#134e4a' }}>বাংলা সংবাদ</a>
            <p className="muted text-sm">এআই সহায়তায় প্রস্তুত, সম্পাদক অনুমোদিত</p>
          </div>
          <nav className="row text-sm">
            <a href="/">প্রচ্ছদ</a>
            <a href="/admin/login">প্রশাসক প্রবেশ</a>
          </nav>
        </div>
        <nav className="row mt-3 text-sm" aria-label="বিভাগসমূহ">
          {OFFICIAL_CATEGORIES.slice(0, 8).map((c) => (
            <a key={c.key} href={`/category/${c.slug}`} className="badge">{c.label}</a>
          ))}
        </nav>
      </div>
    </header>
  );
}
