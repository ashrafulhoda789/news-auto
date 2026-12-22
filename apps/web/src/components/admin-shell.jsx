import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { api } from '../lib/api';

export const ADMIN_NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/sources', label: 'Source' },
  { href: '/admin/collected-news', label: 'Collected News' },
  { href: '/admin/drafts', label: 'Draft' },
  { href: '/admin/review-queue', label: 'Review' },
  { href: '/admin/published', label: 'Publish' },
  { href: '/admin/activity', label: 'Activity' },
  { href: '/admin/settings', label: 'Settings' },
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

  function isActive(href) {
    if (href === '/admin') return pathname === '/admin';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <a href="/" className="admin-brand-name">বাংলা সংবাদ</a>
          <p className="muted text-xs">Admin Dashboard</p>
        </div>
        <nav className="admin-nav" aria-label="প্রশাসন নেভিগেশন">
          {ADMIN_NAV.map((n) => (
            <a key={n.href} href={n.href} className={isActive(n.href) ? 'active' : ''}>{n.label}</a>
          ))}
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <h1 className="text-xl font-bold">{title}</h1>
            {description && <p className="muted text-sm">{description}</p>}
          </div>
          <div className="row text-sm">
            {!loading && (user ? <><span className="muted">{user.name}</span><button className="btn" onClick={logout}>লগআউট</button></> : <a className="btn" href="/admin/login">লগইন</a>)}
          </div>
        </header>
        <div className="admin-content">
          {actions && <div className="admin-actions">{actions}</div>}
          {children}
        </div>
      </div>
    </div>
  );
}