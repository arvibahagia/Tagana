import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface SeoMeta {
  title: string;
  description: string;
  noindex?: boolean;
}

const DEFAULT_META: SeoMeta = {
  title: 'TAGANA Kota Bandung - Taruna Siaga Bencana',
  description:
    'Portal resmi Taruna Siaga Bencana (TAGANA) Kota Bandung, Dinas Sosial. Melayani kesiapsiagaan bencana, logistik sosial, bendahara, dan absensi anggota di 30 Kecamatan Kota Bandung.',
};

const ROUTE_META: Array<{ match: (p: string) => boolean; meta: SeoMeta }> = [
  { match: (p) => p === '/', meta: DEFAULT_META },
  {
    match: (p) => p === '/peta-rawan-bencana',
    meta: {
      title: 'Peta Rawan Bencana - TAGANA Kota Bandung',
      description:
        'Pemantauan cuaca dan sebaran titik rawan bencana di seluruh 30 Kecamatan Kota Bandung.',
    },
  },
  {
    match: (p) => p === '/informasi-publik' || p === '/informasi',
    meta: {
      title: 'Informasi Publik & Berita - TAGANA Kota Bandung',
      description:
        'Pengumuman resmi, edukasi kesiapsiagaan bencana, dan berita kegiatan TAGANA Kota Bandung.',
    },
  },
  {
    match: (p) => p === '/panduan',
    meta: {
      title: 'Panduan Operasional - TAGANA Kota Bandung',
      description:
        'Panduan operasional portal internal, absensi biometrik, laporan anggota, bendahara, dan logistik TAGANA Kota Bandung.',
    },
  },
  {
    match: (p) => p === '/darurat' || p === '/pusat-bantuan' || p === '/hubungi-kami' || p === '/kontak',
    meta: {
      title: 'Kontak Darurat & Mako - TAGANA Kota Bandung',
      description:
        'Daftar nomor penting, kontak Mako TAGANA Kota Bandung, dan layanan darurat 24 jam (112, 110, 113, 115, 119, Tagana, PLN).',
    },
  },
  {
    match: (p) => p === '/tentang',
    meta: {
      title: 'Tentang TAGANA - TAGANA Kota Bandung',
      description:
        'Profil, tugas pokok, dan struktur operasional TAGANA Kota Bandung (Dinas Sosial Kota Bandung).',
    },
  },
  {
    match: (p) => p.startsWith('/verifikasi'),
    meta: {
      title: 'Verifikasi Dokumen Resmi - TAGANA Kota Bandung',
      description:
        'Periksa keaslian tanda tangan elektronik (TTE) dan dokumen resmi TAGANA Kota Bandung.',
    },
  },
  {
    match: (p) =>
      p.startsWith('/admin') ||
      p.startsWith('/anggota') ||
      p.startsWith('/bendahara') ||
      p.startsWith('/logistik') ||
      p.startsWith('/laporan-anggota') ||
      p.startsWith('/absensi') ||
      p.startsWith('/dashboard') ||
      p.startsWith('/pengaturan') ||
      p === '/masuk' ||
      p === '/reset-sandi',
    meta: {
      title: 'Portal Internal - TAGANA Kota Bandung',
      description: 'Portal akun dan operasional internal TAGANA Kota Bandung.',
      noindex: true,
    },
  },
];

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function RouteSeoHead() {
  const { pathname } = useLocation();

  useEffect(() => {
    const matched = ROUTE_META.find((r) => r.match(pathname))?.meta ?? DEFAULT_META;
    // PublicInfoPage manages its own article-specific title/description when a slug is present
    const isArticleDetail = /^\/informasi(-publik)?\/[^/]+/.test(pathname);
    const canonicalUrl = `${window.location.origin}${pathname}`;

    upsertCanonical(canonicalUrl);
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
    upsertMeta('meta[name="robots"]', {
      name: 'robots',
      content: matched.noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    });

    if (!isArticleDetail) {
      document.title = matched.title;
      upsertMeta('meta[name="description"]', { name: 'description', content: matched.description });
      upsertMeta('meta[property="og:title"]', { property: 'og:title', content: matched.title });
      upsertMeta('meta[property="og:description"]', {
        property: 'og:description',
        content: matched.description,
      });
      upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: matched.title });
      upsertMeta('meta[name="twitter:description"]', {
        name: 'twitter:description',
        content: matched.description,
      });
    }
  }, [pathname]);

  return null;
}
