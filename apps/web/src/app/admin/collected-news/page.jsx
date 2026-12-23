'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';
import { STATUS_LABELS_BN, formatDateBn } from '@news-ai/shared';

export default function CollectedNewsPage() {
  const [sourceId, setSourceId] = useState('');
  const query = useMemo(() => {
    const params = new URLSearchParams({ limit: '100' });
    if (sourceId) params.set('sourceId', sourceId);
    return `/collected-news?${params.toString()}`;
  }, [sourceId]);

  const { data, error, loading, reload } = useAdminData(query);
  const sourcesState = useAdminData('/sources');
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');

  const items = data?.items || [];

  const sourceOptions = useMemo(
    () =>
      (sourcesState.data?.items || []).filter(
        (s) => Boolean(s.enabled) && s.permissionStatus === 'approved'
      ),
    [sourcesState.data?.items]
  );

  useEffect(() => {
    if (sourceId && !sourceOptions.some((s) => String(s.id) === String(sourceId))) {
      setSourceId('');
    }
  }, [sourceId, sourceOptions]);

  useEffect(() => {
    const visibleIds = new Set(items.map((n) => String(n.id)));
    setSelectedIds((prev) => prev.filter((id) => visibleIds.has(String(id))));
  }, [items]);

  const allVisibleSelected =
    items.length > 0 && items.every((n) => selectedIds.includes(n.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((n) => n.id));
    }
  }

  function toggleSelectOne(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function sendToDraft(id) {
    setBusyId(id);
    setMessage('');
    try {
      const r = await api.post(`/collected-news/${id}/send-to-draft`, {});
      setMessage(r.message || 'Sent to draft.');
      setMessageType('success');
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      await reload();
    } catch (e) {
      setMessage(e.message || 'Could not send to draft.');
      setMessageType('error');
    } finally {
      setBusyId(null);
    }
  }

  async function bulkSendToDraft() {
    if (selectedIds.length === 0) return;

    setBulkBusy(true);
    setMessage('');
    setBulkProgress(`0/${selectedIds.length}`);

    let successCount = 0;
    let failCount = 0;
    const succeededIds = new Set();

    for (let i = 0; i < selectedIds.length; i += 1) {
      const id = selectedIds[i];
      setBusyId(id);
      try {
        await api.post(`/collected-news/${id}/send-to-draft`, {});
        successCount += 1;
        succeededIds.add(id);
      } catch {
        failCount += 1;
      }
      setBulkProgress(`${i + 1}/${selectedIds.length}`);
    }

    setBusyId(null);
    setBulkBusy(false);
    setBulkProgress('');
    setSelectedIds((prev) => prev.filter((id) => !succeededIds.has(id)));

    if (failCount === 0) {
      setMessage(`${successCount} টি নিউজ ড্রাফটে পাঠানো হয়েছে।`);
      setMessageType('success');
    } else if (successCount > 0) {
      setMessage(`${successCount} টি ড্রাফটে গেছে, ${failCount} টি ব্যর্থ হয়েছে।`);
      setMessageType('error');
    } else {
      setMessage('সিলেক্ট করা নিউজগুলো ড্রাফটে পাঠানো যায়নি।');
      setMessageType('error');
    }

    await reload();
  }

  const isAnyBusy = bulkBusy || busyId !== null;

  return (
    <AdminShell title="Collected News" description="Collected source items and their status">
      {(error || sourcesState.error || message) && (
        <Alert
          message={error || sourcesState.error || message}
          type={(error || sourcesState.error || messageType === 'error') ? 'error' : 'success'}
          onClose={() => setMessage('')}
        />
      )}

      <div className="card p-4 stack">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="w-full sm:w-72">
            <label className="label">Filter by source</label>
            <select
              className="select"
              value={sourceId}
              disabled={isAnyBusy}
              onChange={(e) => setSourceId(e.target.value)}
            >
              <option value="">All Sources</option>
              {sourceOptions.map((s) => (
                <option key={s.id} value={String(s.id)}>{s.name}</option>
              ))}
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm muted">{selectedIds.length} selected</span>
              <button
                className="btn btn-primary"
                disabled={isAnyBusy}
                onClick={bulkSendToDraft}
              >
                {bulkBusy
                  ? `Sending ${bulkProgress}...`
                  : `Send Selected to Draft (${selectedIds.length})`}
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
        ) : items.length === 0 ? (
          <p className="muted">No collected news found.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all collected news"
                      checked={allVisibleSelected}
                      disabled={isAnyBusy}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th>Title</th>
                  <th>Source</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Collected At</th>
                  <th>Link</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((n) => {
                  const isBusy = busyId === n.id;
                  const isChecked = selectedIds.includes(n.id);
                  return (
                    <tr key={n.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${n.title}`}
                          checked={isChecked}
                          disabled={isAnyBusy}
                          onChange={() => toggleSelectOne(n.id)}
                        />
                      </td>
                      <td className="min-w-[220px]">
                        <strong className="block">{n.title}</strong>
                      </td>
                      <td>{n.sourceName}</td>
                      <td>{n.categoryLabel || 'Unassigned'}</td>
                      <td><span className="badge">{STATUS_LABELS_BN[n.status] || n.status}</span></td>
                      <td className="text-xs muted">{formatDateBn(n.collectedAt)}</td>
                      <td>
                        <a
                          className="text-sm"
                          style={{ color: '#0f5f6a' }}
                          href={n.canonicalUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View Link
                        </a>
                      </td>
                      <td>
                        <button
                          className="btn"
                          disabled={isAnyBusy}
                          onClick={() => sendToDraft(n.id)}
                        >
                          {isBusy ? 'Sending...' : (n.status === 'drafted' ? 'In Draft' : 'Send to Draft')}
                        </button>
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