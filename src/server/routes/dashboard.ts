import { Hono } from 'hono';
import { db } from '../db';
import { requireRoles } from '../auth';

export const dashboardRoutes = new Hono();

dashboardRoutes.get('/summary', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const now = new Date();
  const startOfTodayWIB = new Date(
    new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })).setHours(0, 0, 0, 0)
  ).toISOString();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const thirtyDaysAhead = new Date(now.getTime() + 30 * 86400_000).toISOString().slice(0, 10);

  const activeUsers = (db.prepare('SELECT COUNT(*) AS cnt FROM users WHERE is_active = 1 AND deleted_at IS NULL').get() as { cnt: number }).cnt;
  const todayAttendances = (db.prepare('SELECT COUNT(*) AS cnt FROM attendances WHERE check_in_at >= ?').get(startOfTodayWIB) as { cnt: number }).cnt;
  const totalReports = (db.prepare('SELECT COUNT(*) AS cnt FROM reports').get() as { cnt: number }).cnt;
  const pendingReports = (db.prepare("SELECT COUNT(*) AS cnt FROM reports WHERE verification_status = 'PENDING'").get() as { cnt: number }).cnt;

  const incomeRow = db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM finance_ledger WHERE type = 'INCOME'").get() as { total: number };
  const expenseRow = db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM finance_ledger WHERE type = 'EXPENSE'").get() as { total: number };
  const paidPayoutRow = db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM deployment_payouts WHERE status = 'PAID'").get() as { total: number };
  const pendingPayoutCount = (db.prepare("SELECT COUNT(*) AS cnt FROM deployment_payouts WHERE status IN ('PENDING', 'APPROVED')").get() as { cnt: number }).cnt;

  const totalSku = (db.prepare('SELECT COUNT(*) AS cnt FROM logistics_items').get() as { cnt: number }).cnt;
  const monthlyMovements = (db.prepare('SELECT COUNT(*) AS cnt FROM logistics_movements WHERE created_at >= ?').get(startOfMonth) as { cnt: number }).cnt;
  const criticalStockCount = (db.prepare('SELECT COUNT(*) AS cnt FROM logistics_items WHERE current_stock <= min_stock').get() as { cnt: number }).cnt;
  const nearExpiryCount = (db.prepare('SELECT COUNT(*) AS cnt FROM logistics_items WHERE nearest_expiry_date IS NOT NULL AND nearest_expiry_date <= ?').get(thirtyDaysAhead) as { cnt: number }).cnt;

  return c.json({
    personnel: { activeUsers, todayAttendances, totalReports, pendingReports },
    finance: {
      cashBalance: incomeRow.total - expenseRow.total,
      totalPaidPayouts: paidPayoutRow.total,
      pendingPayoutCount,
    },
    logistics: { totalSku, monthlyMovements, criticalStockCount, nearExpiryCount },
  });
});
