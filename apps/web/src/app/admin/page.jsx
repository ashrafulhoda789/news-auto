'use client';

import { useState } from 'react';
import { AdminShell } from '../../components/admin-shell';
import { Alert, useAdminData } from '../../components/client-state';
import { api } from '../../lib/api';
import { formatDateBn, STATUS_LABELS_BN, toBanglaDigits } from '@news-ai/shared';

const ACTIONS = {
  collect: { path: '/collector/run', running: 'সংগ্রহ করা হচ্ছে' },
  analyze: { path: '/analysis/run', running: 'বিশ্লেষণ করা হচ্ছে' },
  pipeline: { path: '/pipeline/run', running: 'প্রক্রিয়া চালানো হচ্ছে' },
};

function bnCount(value) {
  return toBanglaDigits(String(Number(value) || 0));
}

function draftedCount(write) {
  const results = Array.isArray(write?.results) ? write.results : [];
  return results.filter((r) => r?.status === 'drafted').length;
}

function failedCount(result) {
  const results = Array.isArray(result?.results) ? result.results : [];
  return results.filter((r) => r?.status === 'failed').length;
}

function firstCount(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue;
    const n = Number(value);
    if (!Number.isNaN(n)) return n;
  }
  return undefined;
}

function resultOf(r) {
  if (r && r.ok === false) {
    throw new Error(r.error || r.message || 'কাজটি সম্পন্ন করা যায়নি।');
  }
  return r?.result || {};
}

function summarizeCollect(collect = {}) {
  if (collect.ok === false) {
    return { type: 'error', message: collect.error || collect.message || 'সংগ্রহ কাজটি সম্পন্ন করা যায়নি।' };
  }
  if (collect.status === 'failed') {
    return { type: 'error', message: 'সংগ্রহ সম্পন্ন করা যায়নি। সূত্রের ফিড লোড করতে সমস্যা হয়েছে।' };
  }
  if (collect.reason === 'no_eligible_sources') {
    return { type: 'success', message: 'সংগ্রহ সম্পন্ন: সক্রিয় ও অনুমোদিত কোনো সূত্র পাওয়া যায়নি।' };
  }
  const count = firstCount(collect.totalNew);
  if (count === undefined) {
    return { type: 'success', message: 'সংগ্রহ কাজটি সম্পন্ন হয়েছে।' };
  }
  const partial = collect.status === 'partial' ? ' (কিছু সূত্রে সমস্যা হয়েছে)' : '';
  return { type: 'success', message: `সংগ্রহ সম্পন্ন: ${bnCount(count)}টি নতুন সংবাদ সংগৃহীত হয়েছে${partial}।` };
}

function summarizeAnalyze(analyze = {}, write = null) {
  if (analyze.ok === false) {
    return { type: 'error', message: analyze.error || analyze.message || 'বিশ্লেষণ কাজটি সম্পন্ন করা যায়নি।' };
  }
  const processed = firstCount(analyze.processed, analyze.results?.length);
  const drafts = draftedCount(write);
  const failed = failedCount(analyze);
  if (processed === undefined && drafts === 0 && failed === 0) {
    return { type: 'success', message: 'বিশ্লেষণ কাজটি সম্পন্ন হয়েছে।' };
  }
  let message = `বিশ্লেষণ সম্পন্ন: ${bnCount(processed ?? 0)}টি সংবাদ বিশ্লেষণ করা হয়েছে`;
  if (drafts > 0) message += ` ও ${bnCount(drafts)}টি খসড়া তৈরি হয়েছে`;
  message += '।';
  if (failed > 0) message += ` (${bnCount(failed)}টি ব্যর্থ)`;
  return { type: 'success', message };
}

function summarizePipeline(result = {}) {
  const collect = result.collect || {};
  const analyze = result.analyze || {};
  const write = result.write || {};
  if (collect.ok === false || analyze.ok === false || write.ok === false) {
    const failedStep = collect.ok === false ? collect : analyze.ok === false ? analyze : write;
    return { type: 'error', message: failedStep.error || failedStep.message || 'প্রক্রিয়া কাজটি সম্পন্ন করা যায়নি।' };
  }
  if (collect.status === 'failed') {
    return { type: 'error', message: 'সংগ্রহ ধাপ সম্পন্ন করা যায়নি।' };
  }
  if (collect.reason === 'no_eligible_sources') {
    return { type: 'success', message: 'প্রক্রিয়া সম্পন্ন: সক্রিয় ও অনুমোদিত কোনো সূত্র পাওয়া যায়নি।' };
  }
  const collected = firstCount(collect.totalNew);
  const analyzed = firstCount(analyze.processed, analyze.results?.length);
  const drafts = draftedCount(write);
  if (collected === undefined && analyzed === undefined && drafts === 0) {
    return { type: 'success', message: 'প্রক্রিয়া কাজটি সম্পন্ন হয়েছে।' };
  }
  let message = `প্রক্রিয়া সম্পন্ন: ${bnCount(collected ?? 0)}টি নতুন সংবাদ সংগৃহীত, ${bnCount(analyzed ?? 0)}টি বিশ্লেষণ`;
  if (drafts > 0) message += ` ও ${bnCount(drafts)}টি খসড়া তৈরি`;
  message += ' হয়েছে।';
  return { type: 'success', message };
}

function cleanErrorMessage(e) {
  const candidates = [e?.data?.error, e?.data?.message, e?.message];
  const message = candidates.find((v) => typeof v === 'string' && v.trim());
  return message ? message.trim() : 'কাজটি সম্পন্ন করা যায়নি।';
}

export default function AdminOverview() {
  const { data, error, loading, reload } = useAdminData('/admin/overview');
  const [action, setAction] = useState(null);
  const [feedback, setFeedback] = useState(null);

  async function run(key) {
    const config = ACTIONS[key];
    setAction(key);
    setFeedback(null);
    try {
      const r = await api.post(config.path, {});
      const result = resultOf(r);
      const summary = key === 'collect'
        ? summarizeCollect(result)
        : key === 'analyze'
          ? summarizeAnalyze(result, result.write || null)
          : summarizePipeline(result);
      setFeedback(summary);
    } catch (e) {
      setFeedback({ type: 'error', message: cleanErrorMessage(e) });
    } finally {
      setAction(null);
      reload();
    }
  }

  const metrics = data.metrics || {};
  return (
    <AdminShell title="Overview" description="Summary of collected news, drafts, published news, and failed jobs."
      actions={
        <div className="stack" style={{ gap: '.4rem' }}>
          <div className="row w-full" aria-busy={action !== null}>
            <button className="btn" disabled={action !== null} onClick={() => run('collect')}>সংবাদ সংগ্রহ করুন</button>
            <button className="btn" disabled={action !== null} onClick={() => run('analyze')}>এআই বিশ্লেষণ</button>
            <button className="btn btn-primary" disabled={action !== null} onClick={() => run('pipeline')}>সম্পূর্ণ প্রক্রিয়া চালান</button>
          </div>
          {action && (
            <p className="muted text-sm" role="status" aria-live="polite" style={{ margin: 0 }}>
              {ACTIONS[action].running}
            </p>
          )}
        </div>
      }>
      {feedback ? (
        <Alert message={feedback.message} type={feedback.type} onClose={() => setFeedback(null)} />
      ) : error ? (
        <Alert message={error} />
      ) : null}
      <div className="grid-4">
        <div className="card p-4 min-w-0"><p className="muted text-sm">সংগৃহীত সংবাদ</p><p className="text-2xl font-bold">{bnCount(metrics.collected)}</p></div>
        <div className="card p-4 min-w-0"><p className="muted text-sm">পর্যালোচনার অপেক্ষায়</p><p className="text-2xl font-bold">{bnCount(metrics.draftsPending)}</p></div>
        <div className="card p-4 min-w-0"><p className="muted text-sm">প্রকাশিত সংবাদ</p><p className="text-2xl font-bold">{bnCount(metrics.published)}</p></div>
        <div className="card p-4 min-w-0"><p className="muted text-sm">ব্যর্থ</p><p className="text-2xl font-bold">{bnCount(metrics.failedJobs)}</p></div>
      </div>
      <div className="card p-4">
        <h2 className="font-bold mb-3">সাম্প্রতিক কার্যকলাপ</h2>
        {loading ? <p className="muted">লোড হচ্ছে…</p> : (data.recentJobs || []).length === 0 ? <p className="muted">কোনো কার্যকলাপ নেই। প্রথমে সংবাদ সংগ্রহ চালান।</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>ধরন</th><th>অবস্থা</th><th>আইটেম</th><th>সময়</th></tr></thead><tbody>
            {(data.recentJobs || []).map((j) => <tr key={j.id}><td>{j.jobType}</td><td><span className="badge">{STATUS_LABELS_BN[j.status] || j.status}</span></td><td>{j.itemsProcessed}</td><td className="muted text-sm">{formatDateBn(j.startedAt)}</td></tr>)}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
