'use client';

import { useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';
import { STATUS_LABELS_BN, formatDateBn } from '@news-ai/shared';

export default function SourcesPage() {
  const { data, error, loading, reload } = useAdminData('/sources');
  const [form, setForm] = useState({
    name: '',
    homepageUrl: '',
    feedUrl: '',
    sourceType: 'rss',
    language: 'bn',
    pollingIntervalMinutes: 15,
    permissionNotes: '',
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [collectingAll, setCollectingAll] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await api.post('/sources', {
        ...form,
        enabled: false,
        permissionStatus: 'pending_review',
      });
      setForm({ ...form, name: '', homepageUrl: '', feedUrl: '', permissionNotes: '' });
      setMessage('Source added (inactive by default). Toggle Enable to activate and approve.');
      reload();
    } catch (err) {
      setMessage(err.message || 'Failed to add source.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(source) {
    setBusyId(source.id);
    setMessage('');
    const nextEnabled = !source.enabled;
    try {
      const res = await api.patch(`/sources/${source.id}`, { enabled: nextEnabled });
      setMessage(
        res?.message ||
          (nextEnabled
            ? 'Source enabled and approved.'
            : 'Source disabled and approval revoked.')
      );
      reload();
    } catch (err) {
      setMessage(err.message || 'Failed to update source.');
    } finally {
      setBusyId(null);
    }
  }

  async function collectAllEnabled() {
    const firstEnabled = (data?.items || []).find((s) => s.enabled && s.feedUrl);
    if (!firstEnabled) {
      setMessage('Enable at least one RSS source first.');
      return;
    }
    setCollectingAll(true);
    setMessage('');
    try {
      const r = await api.post(`/sources/${firstEnabled.id}/collect`, {});
      setMessage(r?.message || 'Collection completed across enabled sources.');
      reload();
    } catch (err) {
      setMessage(err.message || 'Collection failed.');
    } finally {
      setCollectingAll(false);
    }
  }

  const items = data?.items || [];
  const activeCount = items.filter((s) => s.enabled && s.permissionStatus === 'approved').length;

  return (
    <AdminShell
      title="News Sources"
      description="Enable a source to approve it automatically and include it in multi-source RSS collection."
    >
      {(error || message) && (
        <Alert message={error || message} type={!error && message ? 'success' : 'error'} />
      )}

      <form onSubmit={submit} className="card p-4 stack">
        <h2 className="font-bold">Add New Source</h2>
        <div className="grid-3">
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Homepage URL</label>
            <input
              className="input"
              value={form.homepageUrl}
              onChange={(e) => setForm({ ...form, homepageUrl: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Feed / API URL</label>
            <input
              className="input"
              value={form.feedUrl}
              onChange={(e) => setForm({ ...form, feedUrl: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Type</label>
            <select
              className="select"
              value={form.sourceType}
              onChange={(e) => setForm({ ...form, sourceType: e.target.value })}
            >
              <option value="rss">RSS</option>
              <option value="api">API</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <div>
            <label className="label">Interval (minutes)</label>
            <input
              className="input"
              type="number"
              min="5"
              value={form.pollingIntervalMinutes}
              onChange={(e) =>
                setForm({ ...form, pollingIntervalMinutes: Number(e.target.value) })
              }
            />
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea
            className="textarea"
            rows="2"
            value={form.permissionNotes}
            onChange={(e) => setForm({ ...form, permissionNotes: e.target.value })}
            placeholder="Optional notes"
          />
        </div>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Adding...' : 'Add Source (Inactive)'}
        </button>
      </form>

      <div className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">All Sources</h2>
            <p className="muted text-xs">Active & approved for collection: {activeCount}</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={collectingAll || activeCount === 0}
            onClick={collectAllEnabled}
          >
            {collectingAll ? 'Collecting...' : 'Collect From All Enabled'}
          </button>
        </div>

        {loading ? (
          <p className="muted">Loading...</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>State</th>
                  <th>Feed</th>
                  <th>Last Collected</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const isActive = Boolean(s.enabled && s.permissionStatus === 'approved');
                  const isRowBusy = busyId === s.id;
                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        <br />
                        <span className="muted text-xs">{s.homepageUrl || ''}</span>
                      </td>
                      <td>
                        <span className="badge">
                          {isActive
                            ? 'Enabled (Approved)'
                            : `Disabled (${STATUS_LABELS_BN[s.permissionStatus] || s.permissionStatus || 'revoked'})`}
                        </span>
                      </td>
                      <td className="text-xs muted">{s.feedUrl || '—'}</td>
                      <td className="text-xs muted">
                        {formatDateBn(s.lastFetchedAt) || '—'}
                        <br />
                        {s.lastError && (
                          <span style={{ color: '#9f1239' }}>{s.lastError.slice(0, 60)}</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={isActive ? 'btn' : 'btn btn-primary'}
                          disabled={isRowBusy}
                          onClick={() => toggleEnabled(s)}
                        >
                          {isRowBusy ? 'Saving...' : isActive ? 'Disable' : 'Enable'}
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