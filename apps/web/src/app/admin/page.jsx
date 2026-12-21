'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '../../components/admin-shell';
import { Alert, useAdminData } from '../../components/client-state';
import { api } from '../../lib/api';
import { formatDateBn, STATUS_LABELS_BN } from '@news-ai/shared';

export default function AdminOverview() {
  const { data, error, loading, reload } = useAdminData('/admin/overview');
  const [action, setAction] = useState('');
  const [message, setMessage] = useState('');

  async function run(path, label) {
    setAction(path); setMessage('');
    try {
      const r = await api.post(path, {});
      setMessage(`${label} সম্পন্ন: ${JSON.stringify(r.result || {}).slice(0, 300)}`);
      reload();
    } catch (e) { setMessage(e.message || 'অনুরোধ ব্যর্থ।'); }
    finally { setAction(''); }
  }

  const metrics = data.metrics || {};
  return (
    <AdminShell title="সারাংশ" description="সংগ্রহ, খসড়া ও প্রকাশনা কার্যক্রমের সংক্ষিপ্ত দৃশ্য"
      actions={<>
        <button className="btn" disabled={!!action} onClick={() => run('/collector/run','সংগ্রহ')}>সংবাদ সংগ্রহ করুন</button>
        <button className="btn" disabled={!!action} onClick={() => run('/analysis/run','বিশ্লেষণ')}>এআই বিশ্লেষণ</button>
        <button className="btn btn-primary" disabled={!!action} onClick={() => run('/pipeline/run','সম্পূর্ণ প্রক্রিয়া')}>সম্পূর্ণ প্রক্রিয়া চালান</button>
      </>}>
      {(error || message) && <Alert message={error || message} type={message && !error ? 'success' : 'error'} />}
      <div className="grid-3">
        <div className="card p-4"><p className="muted text-sm">সংগৃহীত সংবাদ</p><p className="text-2xl font-bold">{metrics.collected ?? '—'}</p></div>
        <div className="card p-4"><p className="muted text-sm">পর্যালোচনার অপেক্ষায়</p><p className="text-2xl font-bold">{metrics.draftsReview ?? '—'}</p></div>
        <div className="card p-4"><p className="muted text-sm">প্রকাশিত সংবাদ</p><p className="text-2xl font-bold">{metrics.published ?? '—'}</p></div>
      </div>
      <div className="card p-4">
        <h2 className="font-bold mb-3">সাম্প্রতিক কার্যকলাপ</h2>
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (data.recentJobs || []).length === 0 ? <p className="muted">কোনো কার্যকলাপ নেই। প্রথমে সংবাদ সংগ্রহ চালান।</p> : (
          <table className="table"><thead><tr><th>ধরন</th><th>অবস্থা</th><th>আইটেম</th><th>সময়</th></tr></thead><tbody>
            {(data.recentJobs || []).map((j) => <tr key={j.id}><td>{j.jobType}</td><td><span className="badge">{STATUS_LABELS_BN[j.status] || j.status}</span></td><td>{j.itemsProcessed}</td><td className="muted text-sm">{formatDateBn(j.startedAt)}</td></tr>)}
          </tbody></table>
        )}
      </div>
    </AdminShell>
  );
}
