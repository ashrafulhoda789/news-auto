'use client';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { STATUS_LABELS_BN, formatDateBn } from '@news-ai/shared';

export default function CollectedNewsPage() {
  const { data, error, loading } = useAdminData('/collected-news?limit=100');
  return (
    <AdminShell title="সংগৃহীত সংবাদ" description="ফিড থেকে সংগৃহীত মূল তথ্য ও অবস্থা">
      {error && <Alert message={error} />}
      <div className="card p-4">
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (data.items || []).length === 0 ? <p className="muted">এখনো কোনো সংবাদ সংগৃহীত হয়নি।</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>শিরোনাম</th><th>সূত্র</th><th>অবস্থা</th><th>সংগৃহীত</th><th>লিংক</th></tr></thead><tbody>
            {(data.items || []).map((n) => <tr key={n.id}>
              <td>{n.title}</td><td>{n.sourceName}</td><td><span className="badge">{STATUS_LABELS_BN[n.status] || n.status}</span></td>
              <td className="text-xs muted">{formatDateBn(n.collectedAt)}</td><td><a className="text-sm" style={{color:'#0f5f6a'}} href={n.canonicalUrl} target="_blank" rel="noreferrer">মূল লিংক</a></td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
