import { useEffect, useState } from 'preact/hooks';
import { History } from 'lucide-preact';
import { formatWIB } from '@/lib/format';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  ipAddress: string | null;
  createdAt: string;
  actor?: { name: string; niat: string } | null;
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);

  useEffect(() => {
    fetch('/api/audit-logs', { cache: 'no-store' })
      .then((res) => res.json())
      .then((d) => setLogs(d.logs || []))
      .catch(() => {});
  }, []);

  return (
    <div class="space-y-6">
      <div class="border-b border-slate-200 pb-4 flex items-center gap-3">
        <div class="w-9 h-9 bg-navy text-gold-light flex items-center justify-center"><History class="w-4 h-4" /></div>
        <div>
          <p class="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">Admin Utama • Jejak Keamanan</p>
          <h1 class="text-2xl font-bold text-navy">Audit Log Sistem</h1>
        </div>
      </div>

      <div class="bg-white border border-slate-200 overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
            <tr><th class="px-4 py-3">Waktu WIB</th><th class="px-4 py-3">Aktor</th><th class="px-4 py-3">Aksi</th><th class="px-4 py-3">Entitas</th><th class="px-4 py-3">IP</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            {logs.map((l) => (
              <tr key={l.id} class="hover:bg-slate-50">
                <td class="px-4 py-3 text-xs font-mono text-slate-600 whitespace-nowrap">{formatWIB(l.createdAt, { includeSeconds: true })}</td>
                <td class="px-4 py-3 text-xs"><p class="font-semibold text-navy">{l.actor?.name || 'Sistem'}</p><p class="font-mono text-slate-500">{l.actor?.niat || '-'}</p></td>
                <td class="px-4 py-3 font-mono text-xs font-semibold text-rescue">{l.action}</td>
                <td class="px-4 py-3 text-xs font-mono text-slate-600">{l.entityType}</td>
                <td class="px-4 py-3 text-xs font-mono text-slate-500">{l.ipAddress || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
