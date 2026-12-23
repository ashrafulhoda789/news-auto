'use client';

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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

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
      {menuOpen && <button type="button" className="admin-overlay" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <aside className={`admin-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-brand">
            <a href="/" className="admin-brand-name">বাংলা নিউজ</a>
            <p className="muted text-xs">Admin Dashboard</p>
          </div>
          <button type="button" className="admin-sidebar-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {ADMIN_NAV.map((n) => (
            <a key={n.href} href={n.href} className={isActive(n.href) ? 'active' : ''} onClick={() => setMenuOpen(false)}>{n.label}</a>
          ))}
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button type="button" className="admin-menu-btn" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
            <div className="admin-topbar-title">
              <h1 className="text-xl font-bold">{title}</h1>
              {description && <p className="muted text-sm">{description}</p>}
            </div>
          </div>
          <div className="row text-sm">
            {!loading && (user ? <><span className="muted">{user.name}</span><button className="btn" onClick={logout}>Logout</button></> : <a className="btn" href="/admin/login">লগইন</a>)}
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
