import React from 'react';
import { Link } from 'react-router-dom';
import { PhoneCall, MessageCircle, AlertTriangle, MapPin, ShieldAlert, ArrowRight } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { EMERGENCY_CONTACTS } from '../lib/emergencyContacts';

const KELURAHAN_POSKO = [
  { name: 'Mako TAGANA Kota Bandung', area: 'Belakang Rusunawa Rancacili, Jl. Babakan Karet, Derwati, Kec. Rancasari, Kota Bandung', note: 'Koordinasi 30 Kecamatan Kota Bandung 24 Jam' },
  { name: 'Posko Wilayah Bandung Utara', area: 'Cidadap, Sukasari, Coblong, Cibeunying Kaler', note: 'Koordinasi Kesiapsiagaan Longsor & Banjir Bandang' },
  { name: 'Posko Wilayah Bandung Timur', area: 'Rancasari, Gedebage, Cibiru, Ujungberung, Mandalajati', note: 'Koordinasi Mako TAGANA Kota Bandung & Dapur Umum' },
  { name: 'Posko Wilayah Bandung Selatan', area: 'Buahbatu, Bandung Kidul, Regol, Lengkong, Batununggal', note: 'Koordinasi Genangan & Logistik Bencana' },
  { name: 'Posko Wilayah Bandung Barat & Tengah', area: 'Andir, Cicendo, Sukajadi, Bandung Kulon, Bandung Wetan', note: 'Koordinasi Evakuasi & Penanganan Darurat' },
];

export function EmergencyPage() {
  return (
    <div className="min-h-screen theme-page-bg pb-16">
      <PageHero
        eyebrow="Siaga Darurat 24 Jam"
        title={
          <>
            Nomor <span className="text-mint-300">Darurat Cepat</span>
          </>
        }
        description="Akses panggilan cepat 1x sentuh ke layanan darurat Kota Bandung dan Mako TAGANA Kota Bandung untuk kondisi mendesak."
        icon={ShieldAlert}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="tel:112"
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg transition-colors hover:bg-rose-700"
            >
              <PhoneCall className="h-4 w-4" />
              Panggil Bandung Siaga 112
            </a>
            <Link
              to="/masuk"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              Masuk Portal TAGANA
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      <div className="container-shell -mt-8 relative z-10 space-y-8">
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-950 shadow-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>
            <strong>Prioritas Keselamatan:</strong> Bila kejadian mengancam keselamatan jiwa (kebakaran besar,
            bencana longsor/banjir parah, kecelakaan berat, atau kondisi darurat aktif), <strong>telepon 112</strong>{' '}
            atau hubungi Mako TAGANA Kota Bandung terlebih dahulu untuk koordinasi penanganan cepat.
          </p>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EMERGENCY_CONTACTS.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-100 bg-slate-50 p-1.5">
                    <img
                      src={item.logoUrl}
                      alt={item.name}
                      className="h-full w-full object-contain"
                      loading="lazy"
width={640} height={400} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-ink-950 leading-snug">{item.name}</h2>
                    <p className="text-xs text-slate-500">{item.subtitle}</p>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-lg font-extrabold text-emerald-900">
                  {item.primaryNumber}
                  {item.secondaryNumber ? (
                    <span className="ml-2 text-xs font-semibold text-slate-500">
                      / {item.secondaryNumber}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={item.primaryTelHref}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Telepon
                </a>
                {item.whatsappHref && (
                  <a
                    href={item.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-emerald-700" />
            <h2 className="text-base font-extrabold text-ink-950">Posko Kewilayahan Kota Bandung</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {KELURAHAN_POSKO.map((posko) => (
              <div key={posko.name} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
                <p className="text-xs font-extrabold text-emerald-950">{posko.name}</p>
                <p className="text-[11px] text-slate-600">{posko.area}</p>
                <p className="text-[11px] font-medium text-emerald-800">{posko.note}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <a
              href="https://wa.me/6282298355523?text=Halo%20Mako%20TAGANA%20Kota%20Bandung%2C%20saya%20ingin%20melaporkan%20kejadian%20bencana."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink-950 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Mako TAGANA
            </a>
            <Link
              to="/peta-rawan-bencana"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Lihat Peta Rawan Bencana
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
