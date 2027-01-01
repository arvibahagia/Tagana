import { useEffect, useRef } from 'preact/hooks';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { BANDUNG_CENTER, formatCoords, formatWIB } from '@/lib/format';

export interface MapReportItem {
  id: string;
  reportCode: string;
  category: 'ASSESSMENT' | 'PIKET' | 'KEGIATAN';
  title: string;
  kecamatan: string;
  kelurahan: string;
  latitude: number;
  longitude: number;
  severity?: string | null;
  verificationStatus: string;
  reportedAt: string;
  photosJson?: unknown;
  author?: { name: string; niat: string };
}

const CATEGORY_COLORS: Record<string, string> = {
  ASSESSMENT: '#EA580C', // Safety Orange
  KEGIATAN: '#1D4ED8', // TAGANA Rescue Blue
  PIKET: '#0F766E', // Tactical Teal/Green
};

function createPinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'custom-tagana-pin',
    html: `<div style="
      width: 26px;
      height: 26px;
      background: ${color};
      border: 2px solid #FFFFFF;
      box-shadow: 0 1px 4px rgba(11,25,44,0.45);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      font-family: monospace;
      font-size: 11px;
      font-weight: 700;
    ">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

export default function IncidentMap({
  reports,
  onSelectReport,
}: {
  reports: MapReportItem[];
  onSelectReport?: (reportId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: BANDUNG_CENTER,
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const markerClusterGroup = (L as any).markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 45,
    });
    map.addLayer(markerClusterGroup);

    mapRef.current = map;
    clusterRef.current = markerClusterGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
    };
  }, []);

  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;

    cluster.clearLayers();

    for (const r of reports) {
      if (!Number.isFinite(r.latitude) || !Number.isFinite(r.longitude)) continue;

      const color = CATEGORY_COLORS[r.category] || '#0B192C';
      const letter = r.category === 'ASSESSMENT' ? 'A' : r.category === 'KEGIATAN' ? 'K' : 'P';
      const marker = L.marker([r.latitude, r.longitude], {
        icon: createPinIcon(color, letter),
      });

      const photos = Array.isArray(r.photosJson) ? (r.photosJson as string[]) : [];
      const photoHtml =
        photos.length > 0
          ? `<img src="${photos[0]}" alt="Dokumentasi" style="width:100%;height:90px;object-fit:cover;margin-bottom:6px;border:1px solid #e2e8f0;" />`
          : '';

      const popupContent = document.createElement('div');
      popupContent.style.minWidth = '210px';
      popupContent.style.fontFamily = 'Plus Jakarta Sans, system-ui, sans-serif';
      popupContent.innerHTML = `
        ${photoHtml}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
          <span style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:2px 6px;font-family:monospace;">${r.category}</span>
          <span style="font-size:10px;font-family:monospace;color:#64748b;">${r.reportCode}</span>
        </div>
        <div style="font-size:12px;font-weight:700;color:#0B192C;margin-bottom:4px;line-height:1.3;">${r.title}</div>
        <div style="font-size:11px;color:#334155;margin-bottom:2px;">Kec. ${r.kecamatan}, Kel. ${r.kelurahan}</div>
        <div style="font-size:11px;color:#475569;margin-bottom:2px;">Pelapor: ${r.author?.name ?? '-'}</div>
        <div style="font-size:10px;font-family:monospace;color:#475569;margin-bottom:2px;">${formatWIB(r.reportedAt)}</div>
        <div style="font-size:10px;font-family:monospace;color:#64748b;margin-bottom:8px;">${formatCoords(r.latitude, r.longitude)}</div>
      `;

      const detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.textContent = 'Buka Detail Laporan';
      detailBtn.style.cssText =
        'width:100%;background:#0B192C;color:#fff;border:1px solid #C5A059;font-size:11px;font-weight:600;padding:5px 8px;cursor:pointer;';
      detailBtn.onclick = () => {
        if (onSelectReport) {
          onSelectReport(r.id);
        } else {
          window.history.pushState(null, '', '/dashboard/laporan');
          window.dispatchEvent(new Event('popstate'));
        }
      };
      popupContent.appendChild(detailBtn);

      marker.bindPopup(popupContent);
      cluster.addLayer(marker);
    }
  }, [reports, onSelectReport]);

  return (
    <div className="relative w-full h-[420px] sm:h-[460px] border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute bottom-3 left-3 z-[400] bg-white/95 border border-slate-300 px-3 py-2 text-[11px] flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          <span className="w-2.5 h-2.5 rounded-full bg-safety inline-block" />
          Assessment
        </span>
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          <span className="w-2.5 h-2.5 rounded-full bg-rescue inline-block" />
          Kegiatan
        </span>
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-700 inline-block" />
          Piket
        </span>
      </div>
    </div>
  );
}
