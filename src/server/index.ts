import 'dotenv/config';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { readFile } from 'fs/promises';
import path from 'path';
import { authRoutes } from './routes/auth';
import { dashboardRoutes } from './routes/dashboard';
import { userRoutes } from './routes/users';
import { geofenceRoutes } from './routes/geofences';
import { biometricRoutes } from './routes/biometrics';
import { attendanceRoutes } from './routes/attendances';
import { reportRoutes } from './routes/reports';
import { payoutRoutes } from './routes/payouts';
import { ledgerRoutes } from './routes/ledger';
import { logisticsRoutes } from './routes/logistics';
import { auditRoutes } from './routes/audit';

const app = new Hono();

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', runtime: 'hono', db: 'sqlite' }));

// Mount API routes
app.route('/api/auth', authRoutes);
app.route('/api/dashboard', dashboardRoutes);
app.route('/api/users', userRoutes);
app.route('/api/geofences', geofenceRoutes);
app.route('/api/biometrics', biometricRoutes);
app.route('/api/attendances', attendanceRoutes);
app.route('/api/reports', reportRoutes);
app.route('/api/payouts', payoutRoutes);
app.route('/api/ledger', ledgerRoutes);
app.route('/api/logistics', logisticsRoutes);
app.route('/api/audit-logs', auditRoutes);

// Serve static assets from built Preact app (dist/client) and public/models
app.use('/models/*', serveStatic({ root: './public' }));
app.use('/*', serveStatic({ root: './dist/client' }));

// SPA Fallback for client-side routes (/, /login, /dashboard/*)
app.get('*', async (c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'Endpoint API tidak ditemukan.' }, 404);
  }
  try {
    const html = await readFile(path.join(process.cwd(), 'dist', 'client', 'index.html'), 'utf-8');
    return c.html(html);
  } catch {
    return c.text('Build frontend belum tersedia. Jalankan `npm run build` terlebih dahulu.', 503);
  }
});

const port = Number(process.env.PORT || 3000);
console.log(`TAGANA Kota Bandung (Hono + SQLite) berjalan di http://localhost:${port}`);
serve({ fetch: app.fetch, port });
