import { OFFICIAL_CATEGORIES } from '@news-ai/shared';

const SITE_NAME = import.meta.env.VITE_SITE_NAME || 'বাংলা সংবাদ';
const SITE_TAGLINE = import.meta.env.VITE_SITE_TAGLINE || 'ফ্যাক্ট-ভিত্তিক সাংবাদিকতা, ন্যায্য কণ্ঠস্বর';

export function SiteHeader() {
  return (
    <header className="border-b bg-white">
      <div className="container-shell py-4 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <a href="/" className="block text-2xl font-bold leading-tight text-[#134e4a] sm:text-3xl">
              {SITE_NAME}
            </a>
            <p className="muted mt-1 text-sm leading-snug sm:text-[0.95rem]">{SITE_TAGLINE}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:justify-end sm:pt-1" aria-label="প্রধান নেভিগেশন">
            <a href="/" className="font-medium text-neutral-800 hover:text-[#0f5f6a]">Home</a>
            <a href="/admin/login" className="font-medium text-neutral-800 hover:text-[#0f5f6a]">Admin Dashboard</a>
          </nav>
        </div>
      </div>
    </header>
  );
}
