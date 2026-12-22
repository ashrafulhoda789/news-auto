'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export function useAdminData(path, initial = {}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function reload() {
    setLoading(true); setError('');
    try { setData(await api.get(path)); }
    catch (e) { setError(e.message || 'তথ্য লোড করা যায়নি।'); }
    finally { setLoading(false); }
  }

  useEffect(() => { reload(); }, [path]);
  return { data, setData, error, loading, reload };
}

export function Alert({ message, type = 'error', onClose }) {
  if (!message) return null;
  return (
    <div
      className="card p-3 row"
      role={type === 'error' ? 'alert' : 'status'}
      style={{
        justifyContent: 'space-between',
        flexWrap: 'nowrap',
        borderColor: type === 'error' ? '#fecdd3' : '#a7f3d0',
        background: type === 'error' ? '#fff1f2' : '#ecfdf5',
        color: type === 'error' ? '#9f1239' : '#065f46',
      }}
    >
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="বন্ধ করুন"
          style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', fontWeight: 700, fontSize: '1.1rem', lineHeight: 1, padding: '.1rem .25rem' }}
        >
          ×
        </button>
      )}
    </div>
  );
}
