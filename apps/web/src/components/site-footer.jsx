const SITE_NAME = import.meta.env.VITE_SITE_NAME || 'দৈনিক রাষ্ট্রবাণী';

export function SiteFooter() {
  return (
    <footer className="mt-10 border-t bg-white">
      <div className="container-shell flex flex-col gap-3 py-6 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between sm:py-8">
        <p className="leading-relaxed">© {new Date().getFullYear()} {SITE_NAME}। সব স্বত্ব সংরক্ষিত।</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href="/" className="hover:text-[#0f5f6a]">Home</a>
          <a href="/admin/login" className="hover:text-[#0f5f6a]">Admin</a>
        </div>
      </div>
    </footer>
  );
}
