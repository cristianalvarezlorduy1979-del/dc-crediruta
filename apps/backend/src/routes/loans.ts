import { Router } from 'express';
import { z } from 'zod';
import { simulateLoan } from '@crediruta/shared';
import { prisma } from '../prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';
import {
  createLoanWithSchedule,
  getTodayISO,
  syncOverdueAndLateFees,
} from '../services/loanService';

const router = Router();
router.use(requireAuth);

const simulateSchema = z.object({
  principal: z.number().positive(),
  interestRate: z.number().min(0),
  interestType: z.enum(['SIMPLE', 'FRANCES']),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']),
  termCount: z.number().int().positive().max(365),
  startDate: z.string().min(10),
  skipSundays: z.boolean().optional(),
});

router.post('/simulate', (req, res) => {
  const parsed = simulateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Parámetros de simulación inválidos', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = simulateLoan(parsed.data);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

/**
 * Listado dedicado a clientes/cuotas con retrasos en pagos (Mora)
 */
router.get('/overdue', async (req, res) => {
  await syncOverdueAndLateFees();
  const today = getTodayISO();
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId : undefined;
  const isCollector = req.user!.role === 'COBRADOR';

  const overdueInstallments = await prisma.installment.findMany({
    where: {
      status: 'OVERDUE',
      loan: {
        status: { in: ['OVERDUE', 'ACTIVE', 'DEFAULTED'] },
        ...(routeId ? { routeId } : {}),
        ...(isCollector && !routeId ? { route: { collectorId: req.user!.userId } } : {}),
      },
    },
    include: {
      loan: {
        include: {
          client: true,
          route: { include: { collector: { select: { id: true, name: true } } } },
        },
      },
    },
    orderBy: { dueDate: 'asc' },
  });

  const todayMs = new Date(`${today}T00:00:00Z`).getTime();

  const items = overdueInstallments.map((inst) => {
    const dueMs = new Date(`${inst.dueDate}T00:00:00Z`).getTime();
    const daysLate = Math.max(0, Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24)));
    const pendingQuota = Number(Math.max(0, inst.totalAmount - inst.paidAmount).toFixed(2));
    const pendingLateFee = Number(Math.max(0, inst.lateFeeAmount - inst.lateFeePaid).toFixed(2));

    return {
      installmentId: inst.id,
      installmentNumber: inst.number,
      dueDate: inst.dueDate,
      daysLate,
      pendingQuota,
      pendingLateFee,
      totalDue: Number((pendingQuota + pendingLateFee).toFixed(2)),
      lateFeeWaived: inst.lateFeeWaived,
      loanId: inst.loanId,
      loanCode: inst.loan.code,
      client: {
        id: inst.loan.client.id,
        fullName: inst.loan.client.fullName,
        phone: inst.loan.client.phone,
        address: inst.loan.client.address,
        latitude: inst.loan.client.latitude,
        longitude: inst.loan.client.longitude,
      },
      route: inst.loan.route
        ? {
            id: inst.loan.route.id,
            name: inst.loan.route.name,
            collectorName: inst.loan.route.collector?.name ?? 'Sin asignar',
          }
        : null,
    };
  });

  res.json({
    date: today,
    count: items.length,
    totalOverdueQuota: Number(items.reduce((s, i) => s + i.pendingQuota, 0).toFixed(2)),
    totalLateFees: Number(items.reduce((s, i) => s + i.pendingLateFee, 0).toFixed(2)),
    items,
  });
});

router.get('/', async (req, res) => {
  await syncOverdueAndLateFees();
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId : undefined;
  const clientId = typeof req.query.clientId === 'string' ? req.query.clientId : undefined;
  const isCollector = req.user!.role === 'COBRADOR';

  const loans = await prisma.loan.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(routeId ? { routeId } : {}),
      ...(clientId ? { clientId } : {}),
      ...(isCollector && !routeId ? { route: { collectorId: req.user!.userId } } : {}),
    },
    include: {
      client: { select: { id: true, fullName: true, documentId: true, phone: true } },
      route: { select: { id: true, name: true, collector: { select: { id: true, name: true } } } },
      installments: {
        select: { id: true, status: true, lateFeeAmount: true, lateFeePaid: true, dueDate: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const enriched = loans.map((l) => {
    const paidInstallments = l.installments.filter((i) => i.status === 'PAID').length;
    const overdueInstallments = l.installments.filter((i) => i.status === 'OVERDUE').length;
    const pendingLateFee = Number(
      l.installments.reduce((acc, i) => acc + Math.max(0, i.lateFeeAmount - i.lateFeePaid), 0).toFixed(2)
    );
    return {
      ...l,
      paidInstallments,
      overdueInstallments,
      pendingLateFee,
    };
  });

  res.json(enriched);
});

router.get('/:id', async (req, res) => {
  await syncOverdueAndLateFees();
  const loan = await prisma.loan.findUnique({
    where: { id: req.params.id },
    include: {
      client: true,
      route: { include: { collector: { select: { id: true, name: true } } } },
      createdBy: { select: { id: true, name: true } },
      installments: { orderBy: { number: 'asc' } },
      payments: {
        include: { collector: { select: { id: true, name: true } } },
        orderBy: { paidAt: 'desc' },
      },
    },
  });
  if (!loan) {
    res.status(404).json({ error: 'Préstamo no encontrado' });
    return;
  }
  res.json(loan);
});

const createLoanSchema = z.object({
  clientId: z.string().min(1),
  routeId: z.string().nullable().optional(),
  principal: z.number().positive(),
  interestRate: z.number().min(0),
  interestType: z.enum(['SIMPLE', 'FRANCES']),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']),
  termCount: z.number().int().positive().max(365),
  lateFeeType: z.enum(['PERCENT_DAILY', 'PERCENT_INSTALLMENT', 'FIXED_DAILY', 'FIXED_INSTALLMENT']),
  lateFeeValue: z.number().min(0),
  graceDays: z.number().int().min(0).optional(),
  skipSundays: z.boolean().optional(),
  startDate: z.string().min(10),
  notes: z.string().optional(),
  deductFromCashRegister: z.boolean().optional(),
});

router.post('/', async (req, res) => {
  const parsed = createLoanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos del préstamo inválidos', details: parsed.error.flatten() });
    return;
  }

  try {
    const loan = await createLoanWithSchedule({
      ...parsed.data,
      createdById: req.user!.userId,
    });
    res.status(201).json(loan);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

/**
 * Condonar mora de una cuota (solo administrador)
 */
router.post('/installments/:installmentId/waive-late-fee', requireAdmin, async (req, res) => {
  const inst = await prisma.installment.findUnique({
    where: { id: String(req.params.installmentId) },
  });
  if (!inst) {
    res.status(404).json({ error: 'Cuota no encontrada' });
    return;
  }

  const updated = await prisma.installment.update({
    where: { id: inst.id },
    data: {
      lateFeeWaived: true,
      lateFeeAmount: inst.lateFeePaid,
    },
  });
  res.json(updated);
});

export default router;
