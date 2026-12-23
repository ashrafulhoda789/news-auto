'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function NewsIndexPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/');
  }, [router]);

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex items-center justify-center px-4">
      <div className="text-center">
        <p className="muted">????? ???????? ?????? ?????...</p>
        <a href="/" className="btn mt-4 inline-flex">???????? ?????</a>
      </div>
    </div>
  );
}
