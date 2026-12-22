'use client';

import { useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';
import { SOURCE_PERMISSION_STATUSES, STATUS_LABELS_BN, formatDateBn } from '@news-ai/shared';

export default function SourcesPage() {
  const { data, error, loading, reload } = useAdminData('/sources');
  const [form, setForm] = useState({ name: '', homepageUrl: '', feedUrl: '', sourceType: 'rss', language: 'bn', permissionStatus: 'pending_review', enabled: false, pollingIntervalMinutes: 15, permissionNotes: '' });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try { await api.post('/sources', form); setForm({ ...form, name: '', homepageUrl: '', feedUrl: '', permissionNotes: '' }); setMessage('সূত্র যোগ করা হয়েছে।'); reload(); }
    catch (err) { setMessage(err.message || 'সূত্র যোগ করা যায়নি।'); }
    finally { setBusy(false); }
  }
  async function patch(id, p) {
    setMessage('');
    try { await api.patch(`/sources/${id}`, p); setMessage('সূত্র হালনাগাদ হয়েছে।'); reload(); }
    catch (e) { setMessage(e.message || 'হালনাগাদ ব্যর্থ।'); }
  }
  async function collect(id) {
    setMessage('');
    try { const r = await api.post(`/sources/${id}/collect`, {}); setMessage(`সংগ্রহ সম্পন্ন: ${JSON.stringify(r.result || {})}`); reload(); }
    catch (e) { setMessage(e.message || 'সংগ্রহ ব্যর্থ।'); }
  }

  return (
    <AdminShell title="সংবাদ সূত্র" description="অনুমোদিত ফিড ও API সূত্র পরিচালনা করুন">
      {(error || message) && <Alert message={error || message} type={!error && message ? 'success' : 'error'} />}
      <form onSubmit={submit} className="card p-4 stack">
        <h2 className="font-bold">নতুন সূত্র যোগ করুন</h2>
        <div className="grid-3">
          <div><label className="label">নাম</label><input className="input" required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} /></div>
          <div><label className="label">হোমপেজ URL</label><input className="input" value={form.homepageUrl} onChange={(e)=>setForm({...form,homepageUrl:e.target.value})} /></div>
          <div><label className="label">ফিড/API URL</label><input className="input" value={form.feedUrl} onChange={(e)=>setForm({...form,feedUrl:e.target.value})} /></div>
          <div><label className="label">ধরন</label><select className="select" value={form.sourceType} onChange={(e)=>setForm({...form,sourceType:e.target.value})}><option value="rss">RSS</option><option value="api">API</option><option value="manual">ম্যানুয়াল</option></select></div>
          <div><label className="label">অনুমতি</label><select className="select" value={form.permissionStatus} onChange={(e)=>setForm({...form,permissionStatus:e.target.value})}>{SOURCE_PERMISSION_STATUSES.map(s=><option key={s} value={s}>{STATUS_LABELS_BN[s] || s}</option>)}</select></div>
          <div><label className="label">সময় অন্তর (মিনিট)</label><input className="input" type="number" min="5" value={form.pollingIntervalMinutes} onChange={(e)=>setForm({...form,pollingIntervalMinutes:Number(e.target.value)})} /></div>
        </div>
        <div><label className="label">অনুমতি নোট</label><textarea className="textarea" rows="2" value={form.permissionNotes} onChange={(e)=>setForm({...form,permissionNotes:e.target.value})} placeholder="ফিড ব্যবহারের অনুমতি ও শর্তের উদ্ধৃতি" /></div>
        <label className="row text-sm"><input type="checkbox" checked={form.enabled} onChange={(e)=>setForm({...form,enabled:e.target.checked})} /> সূত্র সক্রিয় করুন</label>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'যোগ করা হচ্ছে…' : 'সূত্র যোগ করুন'}</button>
      </form>

      <div className="card p-4">
        <h2 className="font-bold mb-3">সকল সূত্র</h2>
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>নাম</th><th>অনুমতি</th><th>অবস্থা</th><th>ফিড</th><th>শেষ সংগ্রহ</th><th>অ্যাকশন</th></tr></thead><tbody>
            {(data.items || []).map((s) => <tr key={s.id}>
              <td><strong>{s.name}</strong><br/><span className="muted text-xs">{s.homepageUrl || ''}</span></td>
              <td><span className="badge">{STATUS_LABELS_BN[s.permissionStatus] || s.permissionStatus}</span></td>
              <td><span className="badge">{s.enabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</span></td>
              <td className="text-xs muted">{s.feedUrl || '—'}</td>
              <td className="text-xs muted">{formatDateBn(s.lastFetchedAt) || '—'}<br/>{s.lastError && <span style={{color:'#9f1239'}}>{s.lastError.slice(0,60)}</span>}</td>
              <td className="row">
                <button className="btn" onClick={()=>patch(s.id,{enabled:!s.enabled})}>{s.enabled?'নিষ্ক্রিয়':'সক্রিয়'}</button>
                <button className="btn" onClick={()=>patch(s.id,{permissionStatus: s.permissionStatus==='approved'?'metadata_only':'approved'})}>অনুমতি বদলান</button>
                {s.feedUrl && <button className="btn btn-primary" onClick={()=>collect(s.id)}>সংগ্রহ</button>}
              </td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
