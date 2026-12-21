'use client';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { STATUS_LABELS_BN, formatDateBn, CATEGORY_LABEL_BY_KEY } from '@news-ai/shared';

export default function DraftsPage() {
  const { data, error, loading } = useAdminData('/drafts?limit=100');
  return (
    <AdminShell title="এআই খসড়া" description="সম্পাদক পর্যালোচনার অপেক্ষায় থাকা খসড়া">
      {error && <Alert message={error} />}
      <div className="card p-4">
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (data.items || []).length === 0 ? <p className="muted">এখনো কোনো খসড়া তৈরি হয়নি। প্রথমে সংগ্রহ ও বিশ্লেষণ চালান।</p> : (
          <table className="table"><thead><tr><th>শিরোনাম</th><th>বিভাগ</th><th>অবস্থা</th><th>তৈরি</th><th></th></tr></thead><tbody>
            {(data.items || []).map((d) => <tr key={d.id}>
              <td><strong>{d.title}</strong><br/><span className="muted text-xs">{d.excerpt?.slice(0,110)}…</span></td>
              <td>{CATEGORY_LABEL_BY_KEY[d.category] || d.category}</td>
              <td><span className="badge">{STATUS_LABELS_BN[d.status] || d.status}</span></td>
              <td className="text-xs muted">{formatDateBn(d.createdAt)}</td>
              <td><a className="btn" href={`/admin/drafts/${d.id}`}>পর্যালোচনা</a></td>
            </tr>)}
          </tbody></table>
        )}
      </div>
    </AdminShell>
  );
}
