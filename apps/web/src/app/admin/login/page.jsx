'use client';

import { useState } from 'react';
import { api } from '../../../lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault(); setLoading(true); setMessage('');
    try {
      await api.post('/auth/login', { email, password });
      window.location.href = '/admin';
    } catch (err) {
      setMessage(err.message || 'লগইন ব্যর্থ।');
    } finally { setLoading(false); }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <form onSubmit={submit} className="card p-8" style={{ width: '100%', maxWidth: '420px' }}>
        <h1 className="text-2xl font-bold">প্রশাসক লগইন</h1>
        <p className="muted mt-1">ড্যাশবোর্ডে প্রবেশ করতে অনুমোদিত অ্যাকাউন্ট ব্যবহার করুন।</p>
        {message && <div className="card p-3 mt-4" style={{ background: '#fff1f2', color: '#9f1239', borderColor: '#fecdd3' }}>{message}</div>}
        <div className="stack mt-5">
          <div><label className="label">ইমেইল</label><input className="input" type="email" value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="admin@example.com" required /></div>
          <div><label className="label">পাসওয়ার্ড</label><input className="input" type="password" value={password} onChange={(e)=>setPassword(e.target.value)} placeholder="পাসওয়ার্ড" required /></div>
          <button className="btn btn-primary" disabled={loading}>{loading ? 'লগইন হচ্ছে…' : 'লগইন করুন'}</button>
          <a className="text-sm muted" href="/">← প্রচ্ছদে ফিরুন</a>
        </div>
      </form>
    </div>
  );
}
