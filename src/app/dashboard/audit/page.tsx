'use client';

import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { formatWIB } from '@/lib/format';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string | null;
  createdAt: string;
  detailsJson: Record<string, unknown> | null;
  actor?: { name: string; niat: string; role: string } | null;
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);

  useEffect(() => {
    fetch('/api/audit-logs', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => setLogs(data.logs || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4 flex items-center gap-3">
        <div className="w-9 h-9 bg-navy text-gold-light flex items-center justify-center">
          <History className="w-4 h-4" />
        </div>
        <div>
          <p className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">
            Admin Utama • Jejak Keamanan
          </p>
          <h1 className="text-2xl font-bold text-navy">Audit Log Sistem</h1>
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Waktu WIB</th>
              <th className="px-4 py-3">Aktor</th>
              <th className="px-4 py-3">Aksi</th>
              <th className="px-4 py-3">Entitas</th>
              <th className="px-4 py-3">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada catatan audit log.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                    {formatWIB(log.createdAt, { includeSeconds: true })}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-navy">{log.actor?.name || 'Sistem'}</p>
                    <p className="font-mono text-slate-500">{log.actor?.niat || '-'}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-rescue">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600">
                    {log.entityType}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">
                    {log.ipAddress || '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
