'use client';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { CATEGORY_LABEL_BY_KEY, formatDateBn } from '@news-ai/shared';

function safeNewsHref(slug) {
  const s = typeof slug === 'string' ? slug.trim() : '';
  if (!s) return null;
  return `/news/${encodeURIComponent(s)}`;
}

export default function PublishedPage() {
  const { data, error, loading } = useAdminData('/public/news?limit=100');
  return (
    <AdminShell title="Published News" description="Published articles visible on the public site">
      {error && <Alert message={error} />}
      <div className="card p-4">
        {loading ? <p className="muted">Loading...</p> : (data.items || []).length === 0 ? <p className="muted">No published news yet.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Title</th><th>Category</th><th>Published At</th><th>Action</th></tr></thead><tbody>
            {(data.items || []).map((n) => {
              const href = safeNewsHref(n.slug);
              return (
                <tr key={n.id || n.slug || n.title}>
                  <td className="min-w-[220px]">{n.title}</td>
                  <td>{CATEGORY_LABEL_BY_KEY[n.category] || n.category}</td>
                  <td className="text-xs muted">{formatDateBn(n.publishedAt)}</td>
                  <td>
                    {href
                      ? <a className="btn" href={href} target="_blank" rel="noreferrer noopener">Show</a>
                      : <button className="btn" type="button" disabled title="????? ???, ???? ?????? ???? ??">????? ???</button>}
                  </td>
                </tr>
              );
            })}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
