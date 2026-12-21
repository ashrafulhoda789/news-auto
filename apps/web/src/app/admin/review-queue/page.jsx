'use client';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { CATEGORY_LABEL_BY_KEY, formatDateBn } from '@news-ai/shared';

export default function ReviewQueuePage() {
  const { data, error, loading } = useAdminData('/drafts?status=pending_review&limit=100');
  return (
    <AdminShell title="পর্যালোচনা সারি" description="কেবল এই তালিকার খসড়াসমূহ প্রকাশযোগ্য">
      {error && <Alert message={error} />}
      <div className="card p-4">
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (data.items || []).length === 0 ? <p className="muted">পর্যালোচনার জন্য কোনো খসড়া নেই।</p> : (
          <table className="table"><thead><tr><th>শিরোনাম</th><th>বিভাগ</th><th>তৈরি</th><th></th></tr></thead><tbody>
            {(data.items || []).map((d) => <tr key={d.id}>
              <td>{d.title}</td><td>{CATEGORY_LABEL_BY_KEY[d.category] || d.category}</td><td className="text-xs muted">{formatDateBn(d.createdAt)}</td>
              <td><a className="btn btn-primary" href={`/admin/drafts/${d.id}`}>খুলুন</a></td>
            </tr>)}
          </tbody></table>
        )}
      </div>
    </AdminShell>
  );
}
