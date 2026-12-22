'use client';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { CATEGORY_LABEL_BY_KEY, formatDateBn } from '@news-ai/shared';

export default function PublishedPage() {
  const { data, error, loading } = useAdminData('/public/news?limit=100');
  return (
    <AdminShell title="প্রকাশিত সংবাদ" description="পাবলিক পোর্টালে দৃশ্যমান সংবাদ">
      {error && <Alert message={error} />}
      <div className="card p-4">
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (data.items || []).length === 0 ? <p className="muted">এখনো কোনো সংবাদ প্রকাশিত হয়নি।</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>শিরোনাম</th><th>বিভাগ</th><th>প্রকাশ</th><th></th></tr></thead><tbody>
            {(data.items || []).map((n) => <tr key={n.id}>
              <td>{n.title}</td><td>{CATEGORY_LABEL_BY_KEY[n.category] || n.category}</td><td className="text-xs muted">{formatDateBn(n.publishedAt)}</td>
              <td><a className="btn" href={`/news/${n.slug}`} target="_blank" rel="noreferrer">দেখুন</a></td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
