import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireApiRoles } from '@/lib/auth';

export async function GET() {
  const auth = await requireApiRoles(['ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const now = new Date();
  const startOfTodayWIB = new Date(
    new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })).setHours(0, 0, 0, 0)
  );
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    totalActiveUsers,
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
    prisma.financeLedger.groupBy({
      by: ['type'],
      _sum: { amount: true },
    }),
    prisma.deploymentPayout.aggregate({
      where: { status: 'PAID' },
      _sum: { amount: true },
    }),
    prisma.deploymentPayout.count({
      where: { status: { in: ['PENDING', 'APPROVED'] } },
    }),
    prisma.logisticsItem.findMany({
      select: { currentStock: true, minStock: true, nearestExpiryDate: true },
    }),
    prisma.logisticsMovement.count({ where: { createdAt: { gte: startOfMonth } } }),
  ]);

  const incomeTotal = ledgerRows.find((r) => r.type === 'INCOME')?._sum.amount ?? 0;
  const expenseTotal = ledgerRows.find((r) => r.type === 'EXPENSE')?._sum.amount ?? 0;
  const cashBalance = incomeTotal - expenseTotal;

  const criticalStockCount = logisticsItems.filter((i) => i.currentStock <= i.minStock).length;
  const nearExpiryCount = logisticsItems.filter(
    (i) => i.nearestExpiryDate && i.nearestExpiryDate <= thirtyDaysAhead
  ).length;

  return NextResponse.json({
    personnel: {
      activeUsers: totalActiveUsers,
      todayAttendances,
      totalReports,
      pendingReports,
    },
    finance: {
      cashBalance,
      totalPaidPayouts: paidPayoutAgg._sum.amount ?? 0,
      pendingPayoutCount,
    },
    logistics: {
      totalSku: logisticsItems.length,
      monthlyMovements,
      criticalStockCount,
      nearExpiryCount,
    },
  });
}
