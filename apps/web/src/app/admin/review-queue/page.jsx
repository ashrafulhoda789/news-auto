'use client';
import { useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';
import { CATEGORY_LABEL_BY_KEY, formatDateBn, STATUS_LABELS_BN } from '@news-ai/shared';

export default function ReviewQueuePage() {
  const { data, error, loading, reload } = useAdminData('/drafts?status=in_review&limit=100');
  const [busyId, setBusyId] = useState(null);
  const [publishingAll, setPublishingAll] = useState(false);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  async function publishOne(id) {
    setBusyId(id); setMessage(''); setActionError('');
    try {
      const r = await api.post(`/drafts/${id}/publish`, {});
      setMessage(r.message || 'সংবাদটি প্রকাশিত হয়েছে।');
      await reload();
    } catch (e) {
      setActionError(e.message || 'প্রকাশ ব্যর্থ।');
    } finally {
      setBusyId(null);
    }
  }

  async function publishAll() {
    setMessage(''); setActionError('');
    const count = (data.items || []).length;
    if (!window.confirm(`পর্যালোচনায় থাকা ${count} টি খসড়া একসাথে প্রকাশ করবেন?`)) return;
    setPublishingAll(true);
    try {
      const r = await api.post('/drafts/publish-all', {});
      setMessage(r.message || `${r.count} টি সংবাদ প্রকাশিত হয়েছে।`);
      await reload();
    } catch (e) {
      setActionError(e.message || 'সব প্রকাশ ব্যর্থ।');
    } finally {
      setPublishingAll(false);
    }
  }

  const items = data.items || [];
  return (
    <AdminShell title="পর্যালোচনা সারি" description="কেবল এই তালিকার খসড়াসমূহ প্রকাশযোগ্য"
      actions={<button className="btn btn-primary" disabled={publishingAll || loading || items.length === 0} onClick={publishAll}>
        {publishingAll ? 'প্রকাশ হচ্ছে…' : 'সব প্রকাশ করুন'}
      </button>}>
      {(error || actionError || message) && <Alert message={error || actionError || message} type={error || actionError ? 'error' : 'success'} />}
      <div className="card p-4">
        {loading ? <p className="muted">লোড হচ্ছে…</p> : items.length === 0 ? <p className="muted">পর্যালোচনার জন্য কোনো খসড়া নেই।</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>শিরোনাম</th><th>বিভাগ</th><th>অবস্থা</th><th>তৈরি</th><th></th></tr></thead><tbody>
            {items.map((d) => <tr key={d.id}>
              <td><strong>{d.title}</strong></td>
              <td>{CATEGORY_LABEL_BY_KEY[d.category] || d.category}</td>
              <td><span className="badge">{STATUS_LABELS_BN[d.status] || d.status}</span></td>
              <td className="text-xs muted">{formatDateBn(d.createdAt)}</td>
              <td>
                <div className="row">
                  <a className="btn" href={`/admin/drafts/${d.id}`}>খুলুন</a>
                  <button className="btn btn-primary" disabled={publishingAll || busyId === d.id} onClick={() => publishOne(d.id)}>
                    {busyId === d.id ? 'প্রকাশ হচ্ছে…' : 'প্রকাশ করুন'}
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
