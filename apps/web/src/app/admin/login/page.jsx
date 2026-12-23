'use client';

import { useState } from 'react';
import { api } from '../../../lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      await api.post('/auth/login', { email, password });
      window.location.href = '/admin';
    } catch (err) {
      setMessage(err.message || 'লগইন করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 px-4 py-8 sm:py-12" style={{ display: 'grid', placeItems: 'center' }}>
      <form onSubmit={submit} className="card stack w-full max-w-[420px] p-5 sm:p-8">
        <h1 className="text-2xl font-bold">Admin Login</h1>
        <p className="muted text-sm">Sign in with your admin email and password.</p>
        {message && <div className="card p-3" role="alert" style={{ background: '#fff1f2', color: '#9f1239', borderColor: '#fecdd3' }}>{message}</div>}
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your Email" autoComplete="username" required />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" required />
        </div>
        <button className="btn btn-primary" disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
        <a className="text-sm muted" href="/">Home</a>
      </form>
    </div>
  );
}