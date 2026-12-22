'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '../../../../components/admin-shell';
import { Alert } from '../../../../components/client-state';
import { api } from '../../../../lib/api';
import { CATEGORY_LABEL_BY_KEY, STATUS_LABELS_BN, RELIABILITY_STATUSES, formatDateBn } from '@news-ai/shared';

export default function DraftDetailPage({ params }) {
  const [id, setId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => { params.then((p) => setId(p.id)); }, [params]);
  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    setError('');
    try { const r = await api.get(`/drafts/${id}`); setDraft(r.item); }
    catch (e) { setError(e.message || 'খসড়া লোড করা যায়নি।'); }
  }

  async function save() {
    setMessage(''); setError('');
    try {
      await api.patch(`/drafts/${id}`, {
        title: draft.title, excerpt: draft.excerpt, content: draft.content,
        seoTitle: draft.seoTitle, metaDescription: draft.metaDescription,
        keywords: draft.keywords, category: draft.category, sourceAttribution: draft.sourceAttribution
      });
      setMessage('সম্পাদনা সংরক্ষিত হয়েছে।');
      await load();
    } catch (e) { setError(e.message || 'সংরক্ষণ ব্যর্থ।'); }
  }
  async function sendToReview() {
    setMessage(''); setError('');
    try { const r = await api.post(`/drafts/${id}/review`, {}); setMessage(r.message || 'পর্যালোচনার জন্য পাঠানো হয়েছে।'); await load(); }
    catch (e) { setError(e.message || 'রিভিউয়ে পাঠানো ব্যর্থ।'); }
  }
  async function publish() {
    setMessage(''); setError('');
    try { const r = await api.post(`/drafts/${id}/publish`, {}); setMessage(r.message || 'প্রকাশিত হয়েছে।'); await load(); }
    catch (e) { setError(e.message || 'প্রকাশ ব্যর্থ।'); }
  }
  async function reject() {
    setMessage(''); setError('');
    try { await api.post(`/drafts/${id}/reject`, { reason }); setMessage('খসড়া বাতিল করা হয়েছে।'); setReason(''); await load(); }
    catch (e) { setError(e.message || 'বাতিল ব্যর্থ।'); }
  }
  async function regenerate() {
    setMessage(''); setError('');
    try { const r = await api.post(`/drafts/${id}/generate`, {}); setMessage(r.message || 'নতুন খসড়া তৈরি হয়েছে।'); await load(); }
    catch (e) { setError(e.message || 'পুনরায় তৈরি ব্যর্থ।'); }
  }

  if (!draft) return <AdminShell title="খসড়া পর্যালোচনা" description="লোড হচ্ছে…">{error && <Alert message={error} />}</AdminShell>;
  const a = draft.analysis || {};

  return (
    <AdminShell title="খসড়া পর্যালোচনা" description={draft.slug}
      actions={<>
        <button className="btn" onClick={save}>সংরক্ষণ</button>
        <button className="btn" onClick={regenerate}>এআই দিয়ে পুনরায় তৈরি</button>
        <button className="btn btn-danger" onClick={reject}>বাতিল করুন</button>
        {draft.status === 'pending_review' && <button className="btn" onClick={sendToReview}>রিভিউয়ে পাঠান</button>}
        <button className="btn btn-primary" onClick={publish} disabled={!['in_review', 'pending_review'].includes(draft.status)}>অনুমোদন ও প্রকাশ</button>
      </>}>
      {(error || message) && <Alert message={error || message} type={error ? 'error' : 'success'} />}
      <div className="grid-2">
        <div className="card p-5 stack">
          <div><label className="label">শিরোনাম</label><input className="input" value={draft.title} onChange={(e)=>setDraft({...draft,title:e.target.value})} /></div>
          <div><label className="label">সংক্ষেপ</label><textarea className="textarea" rows="3" value={draft.excerpt} onChange={(e)=>setDraft({...draft,excerpt:e.target.value})} /></div>
          <div><label className="label">মূল পাঠ্য</label><textarea className="textarea" rows="16" value={draft.content} onChange={(e)=>setDraft({...draft,content:e.target.value})} /></div>
          <div><label className="label">বিভাগ</label><select className="select" value={draft.category} onChange={(e)=>setDraft({...draft,category:e.target.value})}>{Object.entries(CATEGORY_LABEL_BY_KEY).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
        </div>
        <div className="stack">
          <div className="card p-5 stack">
            <h2 className="font-bold">SEO ও সূত্র</h2>
            <div><label className="label">SEO শিরোনাম</label><input className="input" value={draft.seoTitle} onChange={(e)=>setDraft({...draft,seoTitle:e.target.value})} /></div>
            <div><label className="label">মেটা বিবরণ</label><textarea className="textarea" rows="3" value={draft.metaDescription} onChange={(e)=>setDraft({...draft,metaDescription:e.target.value})} /></div>
            <div><label className="label">কীওয়ার্ড (কমা দ্বারা আলাদা)</label><input className="input" value={(draft.keywords || []).join(', ')} onChange={(e)=>setDraft({...draft,keywords:e.target.value.split(',').map(s=>s.trim()).filter(Boolean)})} /></div>
            <div><label className="label">সূত্র</label><input className="input" value={draft.sourceAttribution} onChange={(e)=>setDraft({...draft,sourceAttribution:e.target.value})} /></div>
            <div><label className="label">সূত্র লিংক</label>{(draft.sourceUrls || []).map((u)=><a key={u} className="block text-sm" style={{color:'#0f5f6a'}} href={u} target="_blank" rel="noreferrer">{u}</a>)}</div>
          </div>
          <div className="card p-5 stack">
            <h2 className="font-bold">এআই বিশ্লেষণ</h2>
            <p><span className="muted">সিদ্ধান্ত:</span> <span className="badge">{STATUS_LABELS_BN[a.decision] || a.decision || '—'}</span></p>
            <p><span className="muted">বিশ্বাসযোগ্যতা:</span> {STATUS_LABELS_BN[a.reliabilityStatus] || a.reliabilityStatus || '—'}</p>
            <p><span className="muted">প্রাসঙ্গিকতা:</span> {a.relevanceScore ?? '—'}</p>
            <p><span className="muted">কারণ:</span> {a.reason || '—'}</p>
            <div><span className="muted">যাচাইয়ের প্রয়োজন:</span><ul>{(a.claimsToVerify || []).map((c,i)=><li key={i}>• {c}</li>)}</ul></div>
            <p className="text-xs muted">মডেল: {draft.modelId || '—'} · প্রম্পট: {draft.promptVersion || '—'} · তৈরি: {formatDateBn(draft.createdAt)}</p>
          </div>
          <div className="card p-5 stack">
            <h2 className="font-bold">বাতিলের কারণ</h2>
            <textarea className="textarea" rows="2" value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="কেন খসড়া বাতিল করা হচ্ছে" />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
