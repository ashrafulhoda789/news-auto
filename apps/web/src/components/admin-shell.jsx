import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { api } from '../lib/api';

export const ADMIN_NAV = [
  { href: '/admin', label: 'সারাংশ' },
  { href: '/admin/sources', label: 'সংবাদ সূত্র' },
  { href: '/admin/collected-news', label: 'সংগৃহীত সংবাদ' },
  { href: '/admin/drafts', label: 'এআই খসড়া' },
  { href: '/admin/review-queue', label: 'পর্যালোচনা সারি' },
  { href: '/admin/published', label: 'প্রকাশিত সংবাদ' },
  { href: '/admin/activity', label: 'কার্যকলাপ' },
  { href: '/admin/settings', label: 'সেটিংস' },
];

export function AdminShell({ title, description, children, actions }) {
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  async function logout() {
    try { await api.post('/auth/logout'); } catch {}
    window.location.href = '/admin/login';
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', minHeight: '100vh' }}>
      <aside className="border-r bg-white p-4" style={{ display: 'flex', flexDirection: 'column', gap: '.25rem' }}>
        <div className="mb-6">
          <a href="/" className="text-xl font-bold" style={{ color: '#134e4a' }}>বাংলা সংবাদ</a>
          <p className="muted text-xs">প্রশাসক প্যানেল</p>
        </div>
        {ADMIN_NAV.map((n) => (
          <a key={n.href} href={n.href} className="px-3 py-2 rounded-md text-sm" style={{ background: n.href === pathname ? '#e7f2f4' : 'transparent', color: n.href === pathname ? '#0f5f6a' : undefined }}>{n.label}</a>
        ))}
      </aside>
      <main>
        <header className="border-b bg-white px-6 py-4 row" style={{ justifyContent: 'space-between' }}>
          <div><h1 className="text-xl font-bold">{title}</h1>{description && <p className="muted text-sm">{description}</p>}</div>
          <div className="row text-sm">
            {!loading && (user ? <><span className="muted">{user.name}</span><button className="btn" onClick={logout}>লগআউট</button></> : <a className="btn" href="/admin/login">লগইন</a>)}
          </div>
        </header>
        <div className="p-6 stack">
          {actions && <div className="row">{actions}</div>}
          {children}
        </div>
      </main>
    </div>
  );
}
