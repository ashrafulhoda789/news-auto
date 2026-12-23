'use client';

import { useState } from 'react';
import { AdminShell } from '../../../components/admin-shell';
import { Alert, useAdminData } from '../../../components/client-state';
import { api } from '../../../lib/api';

export default function SettingsPage() {
  const { data, error, loading, reload } = useAdminData('/admin/categories');
  const [message, setMessage] = useState('');

  async function patch(id, body) {
    setMessage('');
    try { await api.patch(`/admin/categories/${id}`, body); setMessage('সেটিংস হালনাগাদ হয়েছে।'); reload(); }
    catch (e) { setMessage(e.message || 'হালনাগাদ ব্যর্থ।'); }
  }

  return (
    <AdminShell title="Settings" description="Admin settings for categories and other configurations.">
      {(error || message) && <Alert message={error || message} type={!error && message ? 'success' : 'error'} />}
      <div className="card p-4">
        <h2 className="font-bold mb-2">অফিশিয়াল বিভাগসমূহ</h2>
        <p className="muted text-sm">প্রতি রানে প্রতি বিভাগে সর্বোচ্চ ১ বা ২টি নতুন খসড়া।</p>
        {loading ? <p className="muted mt-3">লোড হচ্ছে…</p> : (
          <div className="table-wrap mt-4"><table className="table"><thead><tr><th>ক্রম</th><th>বিভাগ</th><th>কী</th><th>সক্রিয়</th><th>লক্ষ্যমাত্রা</th></tr></thead><tbody>
            {(data.items || []).map((c,i)=><tr key={c.id}>
              <td>{i+1}</td><td>{c.labelBn}</td><td className="muted text-xs">{c.key}</td>
              <td><button className="btn" onClick={()=>patch(c.id,{enabled:!c.enabled})}>{c.enabled ? 'হ্যাঁ' : 'না'}</button></td>
              <td><select className="select" style={{maxWidth:'80px'}} value={c.targetCount} onChange={(e)=>patch(c.id,{targetCount:Number(e.target.value)})}>
                <option value="1">১</option><option value="2">২</option>
              </select></td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
