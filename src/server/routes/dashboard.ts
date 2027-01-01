import { Hono } from 'hono';
import { prisma } from '../db';
import { requireRoles } from '../auth';

export const dashboardRoutes = new Hono();

dashboardRoutes.get('/summary', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const now = new Date();
  const startOfTodayWIB = new Date(
    new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })).setHours(0, 0, 0, 0)
  );
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    activeUsers,
    todayAttendances,
    totalReports,
    pendingReports,
    ledgerRows,
    paidPayoutAgg,
    pendingPayoutCount,
    logisticsItems,
    monthlyMovements,
  ] = await Promise.all([
    prisma.user.count({ where: { isActive: true, deletedAt: null } }),
    prisma.attendance.count({ where: { checkInAt: { gte: startOfTodayWIB } } }),
    prisma.report.count(),
    prisma.report.count({ where: { verificationStatus: 'PENDING' } }),
    prisma.financeLedger.groupBy({ by: ['type'], _sum: { amount: true } }),
    prisma.deploymentPayout.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } }),
    prisma.deploymentPayout.count({ where: { status: { in: ['PENDING', 'APPROVED'] } } }),
    prisma.logisticsItem.findMany({
      select: { currentStock: true, minStock: true, nearestExpiryDate: true },
    }),
    prisma.logisticsMovement.count({ where: { createdAt: { gte: startOfMonth } } }),
  ]);

  const incomeTotal = ledgerRows.find((r) => r.type === 'INCOME')?._sum.amount ?? 0;
  const expenseTotal = ledgerRows.find((r) => r.type === 'EXPENSE')?._sum.amount ?? 0;

  return c.json({
    personnel: { activeUsers, todayAttendances, totalReports, pendingReports },
    finance: {
      cashBalance: incomeTotal - expenseTotal,
      totalPaidPayouts: paidPayoutAgg._sum.amount ?? 0,
      pendingPayoutCount,
    },
    logistics: {
      totalSku: logisticsItems.length,
      monthlyMovements,
      criticalStockCount: logisticsItems.filter((i) => i.currentStock <= i.minStock).length,
      nearExpiryCount: logisticsItems.filter(
        (i) => i.nearestExpiryDate && i.nearestExpiryDate <= thirtyDaysAhead
      ).length,
    },
  });
});
