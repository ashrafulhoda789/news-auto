'use client';
import { useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';
import { STATUS_LABELS_BN, formatDateBn, CATEGORY_LABEL_BY_KEY } from '@news-ai/shared';

export default function DraftsPage() {
  const { data, error, loading, reload } = useAdminData('/drafts?status=pending_review&limit=100');
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  async function sendToReview(id) {
    setBusyId(id); setMessage(''); setActionError('');
    try {
      const r = await api.post(`/drafts/${id}/review`, {});
      setMessage(r.message || 'খসড়াটি পর্যালোচনার জন্য পাঠানো হয়েছে।');
      await reload();
    } catch (e) {
      setActionError(e.message || 'রিভিউয়ে পাঠানো ব্যর্থ।');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminShell title="এআই খসড়া" description="সম্পাদক পর্যালোচনার অপেক্ষায় থাকা খসড়া">
      {(error || actionError || message) && <Alert message={error || actionError || message} type={error || actionError ? 'error' : 'success'} />}
      <div className="card p-4">
{loading ? <p className="muted">লোড হচ্ছে…</p> : (data.items || []).length === 0 ? <p className="muted">এখনো কোনো খসড়া তৈরি হয়নি। প্রথমে সংগ্রহ ও বিশ্লেষণ চালান।</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>শিরোনাম</th><th>বিভাগ</th><th>অবস্থা</th><th>তৈরি</th><th></th></tr></thead><tbody>
            {(data.items || []).map((d) => <tr key={d.id}>
              <td><strong>{d.title}</strong><br/><span className="muted text-xs">{d.excerpt?.slice(0,110)}…</span></td>
              <td>{CATEGORY_LABEL_BY_KEY[d.category] || d.category}</td>
              <td><span className="badge">{STATUS_LABELS_BN[d.status] || d.status}</span></td>
              <td className="text-xs muted">{formatDateBn(d.createdAt)}</td>
              <td>
                <div className="row">
                  <a className="btn" href={`/admin/drafts/${d.id}`}>পর্যালোচনা</a>
                  <button className="btn btn-primary" disabled={busyId === d.id} onClick={() => sendToReview(d.id)}>
                    {busyId === d.id ? 'পাঠানো হচ্ছে…' : 'রিভিউয়ে পাঠান'}
                  </button>
                </div>
              </td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
