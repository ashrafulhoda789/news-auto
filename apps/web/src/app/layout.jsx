import '../styles/globals.css';

export const metadata = {
  title: 'বাংলা নিউজ প্ল্যাটফর্ম',
  description: 'এআই সহায়তায় সংগৃহীত ও সম্পাদক অনুমোদিত বাংলা সংবাদ প্ল্যাটফর্ম'
};

export default function RootLayout({ children }) {
  return (
    <html lang="bn-BD">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}
