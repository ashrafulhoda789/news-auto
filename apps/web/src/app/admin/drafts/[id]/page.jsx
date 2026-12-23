'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '../../../../components/admin-shell';
import { Alert } from '../../../../components/client-state';
import { api } from '../../../../lib/api';
import { CATEGORY_LABEL_BY_KEY, STATUS_LABELS_BN, formatDateBn } from '@news-ai/shared';

function ActionFeedback({ state }) {
  if (!state?.text) return null;

  const style =
    state.type === 'error'
      ? { color: '#b91c1c' }
      : state.type === 'success'
        ? { color: '#0f766e' }
        : { color: '#475569' };

  return (
    <span className="text-xs font-medium mt-1 block" style={style} role="status" aria-live="polite">
      {state.text}
    </span>
  );
}

export default function DraftDetailPage({ params }) {
  const [id, setId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [feedback, setFeedback] = useState({});

  useEffect(() => {
    params.then((p) => setId(p.id));
  }, [params]);

  useEffect(() => {
    if (id) load();
  }, [id]);

  async function load() {
    setError('');
    try {
      const r = await api.get(`/drafts/${id}`);
      setDraft(r.item);
    } catch (e) {
      setError(e.message || 'খসড়া লোড করা যায়নি।');
    }
  }

  async function runAction(key, loadingText, fn, fallbackSuccess, fallbackError) {
    setBusyAction(key);
    setMessage('');
    setError('');
    setFeedback((prev) => ({ ...prev, [key]: { type: 'loading', text: loadingText } }));

    try {
      const res = await fn();
      const text = res?.message || fallbackSuccess;
      setFeedback((prev) => ({ ...prev, [key]: { type: 'success', text } }));
      setMessage(text);
      await load();
    } catch (e) {
      const text = e?.message || fallbackError;
      setFeedback((prev) => ({ ...prev, [key]: { type: 'error', text } }));
      setError(text);
    } finally {
      setBusyAction('');
    }
  }

  const save = () =>
    runAction(
      'save',
      'সংরক্ষণ হচ্ছে…',
      () =>
        api.patch(`/drafts/${id}`, {
          title: draft.title,
          excerpt: draft.excerpt,
          content: draft.content,
          seoTitle: draft.seoTitle,
          metaDescription: draft.metaDescription,
          keywords: draft.keywords,
          category: draft.category,
          sourceAttribution: draft.sourceAttribution,
        }),
      'সম্পাদনা সংরক্ষিত হয়েছে।',
      'সংরক্ষণ ব্যর্থ।'
    );

  const regenerate = () =>
    runAction(
      'regenerate',
      'এআই দিয়ে পুনরায় তৈরি হচ্ছে…',
      () => api.post(`/drafts/${id}/generate`, {}),
      'নতুন খসড়া তৈরি হয়েছে।',
      'পুনরায় তৈরি ব্যর্থ।'
    );

  const reject = () =>
    runAction(
      'reject',
      'বাতিল করা হচ্ছে…',
      async () => {
        await api.post(`/drafts/${id}/reject`, { reason });
        setReason('');
        return { message: 'খসড়া বাতিল করা হয়েছে।' };
      },
      'খসড়া বাতিল করা হয়েছে।',
      'বাতিল ব্যর্থ।'
    );

  const sendToReview = () =>
    runAction(
      'review',
      'রিভিউয়ে পাঠানো হচ্ছে…',
      () => api.post(`/drafts/${id}/review`, {}),
      'পর্যালোচনার জন্য পাঠানো হয়েছে।',
      'রিভিউয়ে পাঠানো ব্যর্থ।'
    );

  const publish = () =>
    runAction(
      'publish',
      'প্রকাশ করা হচ্ছে…',
      () => api.post(`/drafts/${id}/publish`, {}),
      'প্রকাশিত হয়েছে।',
      'প্রকাশ ব্যর্থ।'
    );

  if (!draft) {
    return (
      <AdminShell title="খসড়া পর্যালোচনা" description="লোড হচ্ছে…">
        {error && <Alert message={error} />}
      </AdminShell>
    );
  }

  const a = draft.analysis || {};
  const isBusy = Boolean(busyAction);

  return (
    <AdminShell
      title="খসড়া পর্যালোচনা"
      description={draft.slug}
      actions={
        <div className="flex flex-wrap items-start gap-2">
          <div className="flex flex-col items-center">
            <button className="btn" onClick={save} disabled={isBusy}>
              {busyAction === 'save' ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ'}
            </button>
            <ActionFeedback state={feedback.save} />
          </div>

          <div className="flex flex-col items-center">
            <button className="btn" onClick={regenerate} disabled={isBusy}>
              {busyAction === 'regenerate' ? 'তৈরি হচ্ছে…' : 'এআই দিয়ে পুনরায় তৈরি'}
            </button>
            <ActionFeedback state={feedback.regenerate} />
          </div>

          <div className="flex flex-col items-center">
            <button className="btn btn-danger" onClick={reject} disabled={isBusy}>
              {busyAction === 'reject' ? 'বাতিল হচ্ছে…' : 'বাতিল করুন'}
            </button>
            <ActionFeedback state={feedback.reject} />
          </div>

          {draft.status === 'pending_review' && (
            <div className="flex flex-col items-center">
              <button className="btn" onClick={sendToReview} disabled={isBusy}>
                {busyAction === 'review' ? 'পাঠানো হচ্ছে…' : 'রিভিউয়ে পাঠান'}
              </button>
              <ActionFeedback state={feedback.review} />
            </div>
          )}

          <div className="flex flex-col items-center">
            <button
              className="btn btn-primary"
              onClick={publish}
              disabled={isBusy || !['in_review', 'pending_review'].includes(draft.status)}
            >
              {busyAction === 'publish' ? 'প্রকাশ হচ্ছে…' : 'অনুমোদন ও প্রকাশ'}
            </button>
            <ActionFeedback state={feedback.publish} />
          </div>
        </div>
      }
    >
      {(error || message) && (
        <Alert message={error || message} type={error ? 'error' : 'success'} />
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="card p-4 sm:p-5 stack min-w-0">
          <div>
            <label className="label">শিরোনাম</label>
            <input
              className="input"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </div>
          <div>
            <label className="label">সংক্ষেপ</label>
            <textarea
              className="textarea"
              rows="3"
              value={draft.excerpt}
              onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
            />
          </div>
          <div>
            <label className="label">মূল পাঠ্য</label>
            <textarea
              className="textarea"
              rows="16"
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
            />
          </div>
          <div>
            <label className="label">বিভাগ</label>
            <select
              className="select"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            >
              {Object.entries(CATEGORY_LABEL_BY_KEY).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="stack min-w-0">
          <div className="card p-4 sm:p-5 stack min-w-0">
            <h2 className="font-bold">SEO ও সূত্র</h2>
            <div>
              <label className="label">SEO শিরোনাম</label>
              <input
                className="input"
                value={draft.seoTitle}
                onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
              />
            </div>
            <div>
              <label className="label">মেটা বিবরণ</label>
              <textarea
                className="textarea"
                rows="3"
                value={draft.metaDescription}
                onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })}
              />
            </div>
            <div>
              <label className="label">কীওয়ার্ড (কমা দ্বারা আলাদা)</label>
              <input
                className="input"
                value={(draft.keywords || []).join(', ')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    keywords: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
            <div>
              <label className="label">সূত্র</label>
              <input
                className="input"
                value={draft.sourceAttribution}
                onChange={(e) => setDraft({ ...draft, sourceAttribution: e.target.value })}
              />
            </div>
            <div>
              <label className="label">সূত্র লিংক</label>
              {(draft.sourceUrls || []).map((u) => (
                <a
                  key={u}
                  className="block text-sm break-all"
                  style={{ color: '#0f5f6a' }}
                  href={u}
                  target="_blank"
                  rel="noreferrer"
                >
                  {u}
                </a>
              ))}
            </div>
          </div>

          <div className="card p-5 stack">
            <h2 className="font-bold">এআই বিশ্লেষণ</h2>
            <p>
              <span className="muted">সিদ্ধান্ত:</span>{' '}
              <span className="badge">{STATUS_LABELS_BN[a.decision] || a.decision || '—'}</span>
            </p>
            <p>
              <span className="muted">বিশ্বাসযোগ্যতা:</span>{' '}
              {STATUS_LABELS_BN[a.reliabilityStatus] || a.reliabilityStatus || '—'}
            </p>
            <p>
              <span className="muted">প্রাসঙ্গিকতা:</span> {a.relevanceScore ?? '—'}
            </p>
            <p>
              <span className="muted">কারণ:</span> {a.reason || '—'}
            </p>
            <div>
              <span className="muted">যাচাইয়ের প্রয়োজন:</span>
              <ul>
                {(a.claimsToVerify || []).map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>
            <p className="text-xs muted">
              মডেল: {draft.modelId || '—'} · প্রম্পট: {draft.promptVersion || '—'} · তৈরি:{' '}
              {formatDateBn(draft.createdAt)}
            </p>
          </div>

          <div className="card p-5 stack">
            <h2 className="font-bold">বাতিলের কারণ</h2>
            <textarea
              className="textarea"
              rows="2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="কেন খসড়া বাতিল করা হচ্ছে"
            />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}