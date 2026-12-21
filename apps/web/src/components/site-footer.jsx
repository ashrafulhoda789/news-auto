export function SiteFooter() {
  return (
    <footer className="border-t bg-white mt-10">
      <div className="container-shell py-8 text-sm muted row" style={{ justifyContent: 'space-between' }}>
        <p>© {new Date().getFullYear()} বাংলা সংবাদ প্ল্যাটফর্ম। সকল অধিকার সংরক্ষিত।</p>
        <div className="row">
          <a href="/">প্রচ্ছদ</a>
          <a href="/admin/login">ড্যাশবোর্ড</a>
        </div>
      </div>
    </footer>
  );
}
