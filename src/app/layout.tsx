import type { Metadata } from 'next';
import 'leaflet/dist/leaflet.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'TAGANA Kota Bandung — Portal Komando & Administrasi Internal',
  description:
    'Sistem informasi operasional, absensi biometrik, logistik, pelaporan, dan administrasi internal Taruna Siaga Bencana Dinas Sosial Kota Bandung.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-canvas text-slate-900 min-h-screen overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
