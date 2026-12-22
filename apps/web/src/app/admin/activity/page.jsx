'use client';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { STATUS_LABELS_BN, formatDateBn } from '@news-ai/shared';

export default function ActivityPage() {
  const jobs = useAdminData('/admin/jobs?limit=100');
  const usage = useAdminData('/admin/ai-usage?limit=100');
  return (
    <AdminShell title="কার্যকলাপ ও এআই ব্যবহার" description="জব লগ এবং মডেল অনুরোধের হিসাব">
      {jobs.error && <Alert message={jobs.error} />}{usage.error && <Alert message={usage.error} />}
      <div className="card p-4">
        <h2 className="font-bold mb-3">জব লগ</h2>
{(jobs.data.items || []).length === 0 ? <p className="muted">কোনো জব লগ নেই।</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>ধরন</th><th>অবস্থা</th><th>আইটেম</th><th>ত্রুটি</th><th>সময়</th></tr></thead><tbody>
              {(jobs.data.items || []).map((j) => <tr key={j.id}><td>{j.jobType}</td><td><span className="badge">{STATUS_LABELS_BN[j.status] || j.status}</span></td><td>{j.itemsProcessed}</td><td className="text-xs muted">{j.errorMessage || '—'}</td><td className="text-xs muted">{formatDateBn(j.startedAt)}</td></tr>)}
            </tbody></table></div>
          )}
      </div>
      <div className="card p-4">
        <h2 className="font-bold mb-3">এআই ব্যবহার</h2>
{(usage.data.items || []).length === 0 ? <p className="muted">এখনো কোনো এআই অনুরোধ নেই।</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>কাজ</th><th>মডেল</th><th>ইনপুট</th><th>আউটপুট</th><th>অবস্থা</th><th>সময়</th></tr></thead><tbody>
              {(usage.data.items || []).map((u) => <tr key={u.id}><td>{u.taskType}</td><td className="text-xs">{u.modelId}</td><td>{u.inputTokens ?? 'অজানা'}</td><td>{u.outputTokens ?? 'অজানা'}</td><td>{u.status}</td><td className="text-xs muted">{formatDateBn(u.createdAt)}</td></tr>)}
            </tbody></table></div>
          )}
      </div>
    </AdminShell>
  );
}
