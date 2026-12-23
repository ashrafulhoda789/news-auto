'use client';
import { useEffect, useMemo, useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';
import { STATUS_LABELS_BN, formatDateBn, CATEGORY_LABEL_BY_KEY } from '@news-ai/shared';

const STATUS_PRIORITY = {
  pending_review: 0,
  draft: 1,
  in_review: 2,
  approved: 3,
  published: 4,
  rejected: 5,
};

function getTimestamp(item) {
  const raw = item.updatedAt || item.createdAt || 0;
  const ts = Date.parse(raw);
  return Number.isNaN(ts) ? 0 : ts;
}

export default function DraftsPage() {
  const [statusFilter, setStatusFilter] = useState('all');

  const endpoint = useMemo(() => {
    const params = new URLSearchParams({ limit: '100', sort: 'newest' });
    if (statusFilter && statusFilter !== 'all') {
      params.set('status', statusFilter);
    }
    return `/drafts?${params.toString()}`;
  }, [statusFilter]);

  const { data, error, loading, reload } = useAdminData(endpoint);
  const [busyId, setBusyId] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkAction, setBulkAction] = useState('');
  const [bulkProgress, setBulkProgress] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const sortedItems = useMemo(() => {
    const list = [...(data?.items || [])];
    return list.sort((a, b) => {
      const pa = STATUS_PRIORITY[a.status] ?? 99;
      const pb = STATUS_PRIORITY[b.status] ?? 99;
      if (pa !== pb) return pa - pb;

      const timeDiff = getTimestamp(b) - getTimestamp(a);
      if (timeDiff !== 0) return timeDiff;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }, [data?.items]);

  useEffect(() => {
    const visibleIds = new Set(sortedItems.map((d) => String(d.id)));
    setSelectedIds((prev) => prev.filter((id) => visibleIds.has(String(id))));
  }, [sortedItems]);

  const allVisibleSelected =
    sortedItems.length > 0 && sortedItems.every((d) => selectedIds.includes(d.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sortedItems.map((d) => d.id));
    }
  }

  function toggleSelectOne(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function sendToReview(id) {
    setBusyId(id); setBusyAction('review'); setMessage(''); setActionError('');
    try {
      const r = await api.post(`/drafts/${id}/review`, {});
      setMessage(r.message || 'Draft sent to review queue.');
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      await reload();
    } catch (e) {
      setActionError(e.message || 'Could not send to review.');
    } finally {
      setBusyId(null); setBusyAction('');
    }
  }

  async function removeDraft(id) {
    const okConfirm = window.confirm('Remove this draft? This will delete it from the drafts list.');
    if (!okConfirm) return;
    setBusyId(id); setBusyAction('remove'); setMessage(''); setActionError('');
    try {
      const r = await api.del(`/drafts/${id}`);
      setMessage(r.message || 'Draft removed.');
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      await reload();
    } catch (e) {
      setActionError(e.message || 'Could not remove draft.');
    } finally {
      setBusyId(null); setBusyAction('');
    }
  }

  async function bulkSendToReview() {
    if (selectedIds.length === 0) return;

    setBulkBusy(true);
    setBulkAction('review');
    setBusyAction('review');
    setMessage('');
    setActionError('');
    setBulkProgress(`0/${selectedIds.length}`);

    let sentCount = 0;
    let failedCount = 0;
    const sentIds = new Set();

    for (let i = 0; i < selectedIds.length; i += 1) {
      const id = selectedIds[i];
      setBusyId(id);
      try {
        await api.post(`/drafts/${id}/review`, {});
        sentCount += 1;
        sentIds.add(id);
      } catch {
        failedCount += 1;
      }
      setBulkProgress(`${i + 1}/${selectedIds.length}`);
    }

    setBusyId(null);
    setBusyAction('');
    setBulkBusy(false);
    setBulkAction('');
    setBulkProgress('');
    setSelectedIds((prev) => prev.filter((id) => !sentIds.has(id)));

    if (failedCount === 0) {
      setMessage(`${sentCount} টি ড্রাফট রিভিউতে পাঠানো হয়েছে।`);
    } else if (sentCount > 0) {
      setActionError(`${sentCount} টি রিভিউতে গেছে, ${failedCount} টি ব্যর্থ হয়েছে।`);
    } else {
      setActionError('সিলেক্ট করা ড্রাফটগুলো রিভিউতে পাঠানো যায়নি।');
    }

    await reload();
  }

  async function bulkRemoveDrafts() {
    if (selectedIds.length === 0) return;
    const okConfirm = window.confirm(
      `Remove ${selectedIds.length} selected draft(s)? This will delete them from the drafts list.`
    );
    if (!okConfirm) return;

    setBulkBusy(true);
    setBulkAction('remove');
    setBusyAction('remove');
    setMessage('');
    setActionError('');
    setBulkProgress(`0/${selectedIds.length}`);

    let removedCount = 0;
    let failedCount = 0;
    const removedIds = new Set();

    for (let i = 0; i < selectedIds.length; i += 1) {
      const id = selectedIds[i];
      setBusyId(id);
      try {
        await api.del(`/drafts/${id}`);
        removedCount += 1;
        removedIds.add(id);
      } catch {
        failedCount += 1;
      }
      setBulkProgress(`${i + 1}/${selectedIds.length}`);
    }

    setBusyId(null);
    setBusyAction('');
    setBulkBusy(false);
    setBulkAction('');
    setBulkProgress('');
    setSelectedIds((prev) => prev.filter((id) => !removedIds.has(id)));

    if (failedCount === 0) {
      setMessage(`${removedCount} টি ড্রাফট মুছে ফেলা হয়েছে।`);
    } else if (removedCount > 0) {
      setActionError(`${removedCount} টি ড্রাফট মুছেছে, ${failedCount} টি ব্যর্থ হয়েছে।`);
    } else {
      setActionError('সিলেক্ট করা ড্রাফটগুলো মুছে ফেলা যায়নি।');
    }

    await reload();
  }

  const isAnyBusy = bulkBusy || busyId !== null;

  return (
    <AdminShell title="AI Drafts" description="AI-generated drafts waiting for review">
      {(error || actionError || message) && (
        <Alert
          message={error || actionError || message}
          type={error || actionError ? 'error' : 'success'}
          onClose={() => { setMessage(''); setActionError(''); }}
        />
      )}

      <div className="card p-4 stack">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="label m-0">Status</label>
            <select
              className="select max-w-[220px]"
              value={statusFilter}
              disabled={isAnyBusy}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Drafts</option>
              <option value="pending_review">Pending Review</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm muted">{selectedIds.length} selected</span>
              <button
                className="btn btn-primary"
                disabled={isAnyBusy}
                onClick={bulkSendToReview}
              >
                {bulkBusy && bulkAction === 'review'
                  ? `Sending ${bulkProgress}...`
                  : `Send Selected to Review (${selectedIds.length})`}
              </button>
              <button
                className="btn btn-danger"
                disabled={isAnyBusy}
                onClick={bulkRemoveDrafts}
              >
                {bulkBusy && bulkAction === 'remove'
                  ? `Removing ${bulkProgress}...`
                  : `Remove Selected (${selectedIds.length})`}
              </button>
              <button
                className="btn"
                disabled={isAnyBusy}
                onClick={() => setSelectedIds([])}
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <p className="muted">Loading...</p>
        ) : sortedItems.length === 0 ? (
          <p className="muted">No drafts found for this filter. Run collection and analysis first.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all drafts"
                      checked={allVisibleSelected}
                      disabled={isAnyBusy}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((d) => {
                  const isBusy = busyId === d.id;
                  const isChecked = selectedIds.includes(d.id);
                  return (
                    <tr key={d.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${d.title}`}
                          checked={isChecked}
                          disabled={isAnyBusy}
                          onChange={() => toggleSelectOne(d.id)}
                        />
                      </td>
                      <td className="min-w-[220px]">
                        <strong>{d.title}</strong><br />
                        <span className="muted text-xs">
                          {d.excerpt?.slice(0, 110)}{d.excerpt?.length > 110 ? '…' : ''}
                        </span>
                      </td>
                      <td>{CATEGORY_LABEL_BY_KEY[d.category] || d.category}</td>
                      <td><span className="badge">{STATUS_LABELS_BN[d.status] || d.status}</span></td>
                      <td className="text-xs muted">{formatDateBn(d.createdAt)}</td>
                      <td>
                        <div className="row">
                          <a className="btn" href={`/admin/drafts/${d.id}`}>Edit</a>
                          <button className="btn btn-primary" disabled={isAnyBusy} onClick={() => sendToReview(d.id)}>
                            {isBusy && busyAction === 'review' ? 'Sending...' : 'Send to Review'}
                          </button>
                          <button className="btn btn-danger" disabled={isAnyBusy} onClick={() => removeDraft(d.id)}>
                            {isBusy && busyAction === 'remove' ? 'Removing...' : 'Remove'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}