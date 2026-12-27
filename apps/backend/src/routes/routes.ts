import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { getTodayISO, syncOverdueAndLateFees } from '../services/loanService';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const isCollector = req.user!.role === 'COBRADOR';
  const routes = await prisma.route.findMany({
    where: isCollector ? { collectorId: req.user!.userId, active: true } : undefined,
    include: {
      collector: { select: { id: true, name: true, email: true, phone: true } },
      _count: { select: { clients: true, loans: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json(routes);
});

/**
 * Agenda de cobro del día por ruta (usada principalmente en la App Móvil del cobrador)
 */
router.get('/today-agenda', async (req, res) => {
  await syncOverdueAndLateFees();
  const today = getTodayISO();
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId : undefined;

  const isCollector = req.user!.role === 'COBRADOR';
  const whereLoan: Record<string, unknown> = {
    status: { in: ['ACTIVE', 'OVERDUE'] },
  };

  if (routeId) {
    whereLoan.routeId = routeId;
  } else if (isCollector) {
    whereLoan.route = { collectorId: req.user!.userId };
  }

  const loans = await prisma.loan.findMany({
    where: whereLoan,
    include: {
      client: true,
      route: { include: { collector: { select: { id: true, name: true } } } },
      installments: {
        where: { status: { not: 'PAID' } },
        orderBy: { number: 'asc' },
      },
    },
  });

  // Ordenar por el orden de visita en ruta del cliente (routeOrder)
  const items = loans
    .map((loan) => {
      const overdueInsts = loan.installments.filter((i) => i.dueDate < today);
      const todayInst = loan.installments.find((i) => i.dueDate === today);
      const nextInst = loan.installments[0];

      const overdueAmount = overdueInsts.reduce(
        (sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount) + Math.max(0, i.lateFeeAmount - i.lateFeePaid),
        0
      );
      const todayDueAmount = todayInst
        ? Math.max(0, todayInst.totalAmount - todayInst.paidAmount)
        : 0;
      const totalSuggestedToCollect = Number((overdueAmount + todayDueAmount).toFixed(2));

      return {
        loanId: loan.id,
        loanCode: loan.code,
        loanStatus: loan.status,
        frequency: loan.frequency,
        remainingAmount: loan.remainingAmount,
        installmentAmount: loan.installmentAmount,
        client: {
          id: loan.client.id,
          fullName: loan.client.fullName,
          phone: loan.client.phone,
          address: loan.client.address,
          referenceNotes: loan.client.referenceNotes,
          latitude: loan.client.latitude,
          longitude: loan.client.longitude,
          routeOrder: loan.client.routeOrder,
        },
        route: loan.route ? { id: loan.route.id, name: loan.route.name } : null,
        overdueCount: overdueInsts.length,
        overdueAmount: Number(overdueAmount.toFixed(2)),
        dueToday: Boolean(todayInst),
        todayDueAmount: Number(todayDueAmount.toFixed(2)),
        totalSuggestedToCollect:
          totalSuggestedToCollect > 0
            ? totalSuggestedToCollect
            : nextInst
            ? Number(Math.max(0, nextInst.totalAmount - nextInst.paidAmount).toFixed(2))
            : 0,
        nextDueDate: nextInst?.dueDate ?? null,
        nextInstallmentId: nextInst?.id ?? null,
        nextInstallmentNumber: nextInst?.number ?? null,
      };
    })
    .sort((a, b) => {
      // Primero prioridad de orden de ruta, luego morosos
      if (a.client.routeOrder !== b.client.routeOrder) {
        return a.client.routeOrder - b.client.routeOrder;
      }
      return b.overdueCount - a.overdueCount;
    });

  res.json({
    date: today,
    totalStops: items.length,
    totalExpectedToday: Number(items.reduce((s, i) => s + i.totalSuggestedToCollect, 0).toFixed(2)),
    overdueStops: items.filter((i) => i.overdueCount > 0).length,
    items,
  });
});

router.get('/:id', async (req, res) => {
  const route = await prisma.route.findUnique({
    where: { id: req.params.id },
    include: {
      collector: { select: { id: true, name: true, email: true, phone: true } },
      clients: {
        orderBy: { routeOrder: 'asc' },
        include: {
          loans: {
            where: { status: { in: ['ACTIVE', 'OVERDUE'] } },
            select: { id: true, code: true, remainingAmount: true, status: true },
          },
        },
      },
    },
  });
  if (!route) {
    res.status(404).json({ error: 'Ruta no encontrada' });
    return;
  }
  res.json(route);
});

const createRouteSchema = z.object({
  name: z.string().min(2),
  zone: z.string().min(2),
  description: z.string().optional(),
  collectorId: z.string().nullable().optional(),
});

router.post('/', requireAdmin, async (req, res) => {
  const parsed = createRouteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de ruta inválidos', details: parsed.error.flatten() });
    return;
  }
  const created = await prisma.route.create({
    data: {
      name: parsed.data.name,
      zone: parsed.data.zone,
      description: parsed.data.description,
      collectorId: parsed.data.collectorId || null,
    },
    include: { collector: { select: { id: true, name: true } } },
  });
  res.status(201).json(created);
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const { name, zone, description, collectorId, active } = req.body;
  const updated = await prisma.route.update({
    where: { id: String(req.params.id) },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(zone !== undefined ? { zone } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(collectorId !== undefined ? { collectorId: collectorId || null } : {}),
      ...(active !== undefined ? { active: Boolean(active) } : {}),
    },
    include: { collector: { select: { id: true, name: true } } },
  });
  res.json(updated);
});

/**
 * Reordenar el orden de visita de clientes en la ruta
 */
router.put('/:id/order', requireAuth, async (req, res) => {
  const schema = z.object({
    clientIds: z.array(z.string()),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Lista de clientIds inválida' });
    return;
  }

  await prisma.$transaction(
    parsed.data.clientIds.map((clientId, idx) =>
      prisma.client.update({
        where: { id: clientId },
        data: { routeId: String(req.params.id), routeOrder: idx + 1 },
      })
    )
  );

  res.json({ ok: true });
});

export default router;
