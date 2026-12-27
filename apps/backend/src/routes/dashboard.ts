import { Router } from 'express';
import { prisma } from '../prisma';
import { requireAuth } from '../middleware/auth';
import { getTodayISO, syncOverdueAndLateFees } from '../services/loanService';

const router = Router();
router.use(requireAuth);

router.get('/summary', async (_req, res) => {
  await syncOverdueAndLateFees();
  const today = getTodayISO();

  const [loans, overdueInstallments, todayPayments, openBoxes, routes, clientsCount, recentPayments] =
    await Promise.all([
      prisma.loan.findMany({
        select: {
          principal: true,
          totalInterest: true,
          totalAmount: true,
          paidAmount: true,
          remainingAmount: true,
          status: true,
          routeId: true,
        },
      }),
      prisma.installment.findMany({
        where: { status: 'OVERDUE' },
        select: {
          totalAmount: true,
          paidAmount: true,
          lateFeeAmount: true,
          lateFeePaid: true,
          loanId: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          paidAt: {
            gte: new Date(`${today}T00:00:00.000Z`),
            lte: new Date(`${today}T23:59:59.999Z`),
          },
        },
        select: { amount: true, appliedToInterest: true, appliedToLateFee: true, appliedToPrincipal: true },
      }),
      prisma.cashRegister.findMany({
        where: { status: 'OPEN' },
        include: { collector: { select: { name: true } }, route: { select: { name: true } } },
      }),
      prisma.route.findMany({
        include: {
          collector: { select: { name: true } },
          loans: {
            where: { status: { in: ['ACTIVE', 'OVERDUE'] } },
            select: { remainingAmount: true, status: true },
          },
          _count: { select: { clients: true } },
        },
      }),
      prisma.client.count(),
      prisma.payment.findMany({
        orderBy: { paidAt: 'desc' },
        take: 14,
        include: {
          client: { select: { fullName: true } },
          loan: { select: { code: true } },
          collector: { select: { name: true } },
        },
      }),
    ]);

  const activeLoans = loans.filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE');
  const overdueLoans = loans.filter((l) => l.status === 'OVERDUE');
  const totalCapitalPlaced = activeLoans.reduce((s, l) => s + l.principal, 0);
  const totalReceivable = activeLoans.reduce((s, l) => s + l.remainingAmount, 0);
  const totalCollectedAllTime = loans.reduce((s, l) => s + l.paidAmount, 0);
  const collectedToday = todayPayments.reduce((s, p) => s + p.amount, 0);

  const overdueAmount = overdueInstallments.reduce(
    (s, i) => s + Math.max(0, i.totalAmount - i.paidAmount),
    0
  );
  const pendingLateFees = overdueInstallments.reduce(
    (s, i) => s + Math.max(0, i.lateFeeAmount - i.lateFeePaid),
    0
  );

  // Tendencia de cobros últimos 7 días
  const last7Days: { date: string; collected: number }[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const dayPayments = await prisma.payment.aggregate({
      where: {
        paidAt: {
          gte: new Date(`${iso}T00:00:00.000Z`),
          lte: new Date(`${iso}T23:59:59.999Z`),
        },
      },
      _sum: { amount: true },
    });
    last7Days.push({
      date: iso.slice(5),
      collected: Number((dayPayments._sum.amount ?? 0).toFixed(2)),
    });
  }

  res.json({
    date: today,
    kpis: {
      totalClients: clientsCount,
      activeLoansCount: activeLoans.length,
      overdueLoansCount: overdueLoans.length,
      totalCapitalPlaced: Number(totalCapitalPlaced.toFixed(2)),
      totalReceivable: Number(totalReceivable.toFixed(2)),
      totalCollectedAllTime: Number(totalCollectedAllTime.toFixed(2)),
      collectedToday: Number(collectedToday.toFixed(2)),
      overdueAmount: Number(overdueAmount.toFixed(2)),
      pendingLateFees: Number(pendingLateFees.toFixed(2)),
      openCashRegistersCount: openBoxes.length,
    },
    last7Days,
    routePerformance: routes.map((r) => ({
      id: r.id,
      name: r.name,
      zone: r.zone,
      collectorName: r.collector?.name ?? 'Sin asignar',
      clientsCount: r._count.clients,
      activeLoans: r.loans.length,
      overdueLoans: r.loans.filter((l) => l.status === 'OVERDUE').length,
      receivable: Number(r.loans.reduce((s, l) => s + l.remainingAmount, 0).toFixed(2)),
    })),
    openBoxes: openBoxes.map((b) => ({
      id: b.id,
      collectorName: b.collector.name,
      routeName: b.route?.name ?? 'General',
      openingBalance: b.openingBalance,
      totalCollected: b.totalCollected,
      totalExpenses: b.totalExpenses,
      expectedBalance: b.expectedBalance,
    })),
    recentPayments,
  });
});

export default router;
