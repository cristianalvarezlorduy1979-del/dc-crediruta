import { Router } from 'express';
import { z } from 'zod';
import { roundMoney } from '@crediruta/shared';
import { prisma } from '../prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { getTodayISO } from '../services/loanService';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const isCollector = req.user!.role === 'COBRADOR';
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const date = typeof req.query.date === 'string' ? req.query.date : undefined;

  const registers = await prisma.cashRegister.findMany({
    where: {
      ...(isCollector ? { collectorId: req.user!.userId } : {}),
      ...(status ? { status } : {}),
      ...(date ? { date } : {}),
    },
    include: {
      collector: { select: { id: true, name: true, email: true } },
      route: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
      movements: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: [{ date: 'desc' }, { openedAt: 'desc' }],
    take: 100,
  });

  res.json(registers);
});

/**
 * Obtiene la caja del día actual del usuario autenticado (cobrador o admin)
 */
router.get('/today', async (req, res) => {
  const today = getTodayISO();
  const box = await prisma.cashRegister.findFirst({
    where: {
      collectorId: req.user!.userId,
      date: today,
    },
    include: {
      route: { select: { id: true, name: true } },
      movements: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { openedAt: 'desc' },
  });
  res.json({ date: today, cashRegister: box });
});

const openSchema = z.object({
  openingBalance: z.number().min(0),
  routeId: z.string().nullable().optional(),
  collectorId: z.string().optional(),
  notes: z.string().optional(),
});

router.post('/open', async (req, res) => {
  const parsed = openSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos inválidos para apertura de caja' });
    return;
  }

  const today = getTodayISO();
  const targetCollectorId =
    req.user!.role === 'ADMIN' && parsed.data.collectorId
      ? parsed.data.collectorId
      : req.user!.userId;

  const existingOpen = await prisma.cashRegister.findFirst({
    where: {
      collectorId: targetCollectorId,
      date: today,
      status: 'OPEN',
    },
  });
  if (existingOpen) {
    res.status(409).json({ error: 'Ya existe una caja abierta hoy para este cobrador' });
    return;
  }

  let routeId = parsed.data.routeId ?? null;
  if (!routeId) {
    const collectorRoute = await prisma.route.findFirst({
      where: { collectorId: targetCollectorId, active: true },
    });
    routeId = collectorRoute?.id ?? null;
  }

  const balance = roundMoney(parsed.data.openingBalance);
  const created = await prisma.cashRegister.create({
    data: {
      date: today,
      collectorId: targetCollectorId,
      routeId,
      openingBalance: balance,
      expectedBalance: balance,
      status: 'OPEN',
      notes: parsed.data.notes,
      movements:
        balance > 0
          ? {
              create: {
                type: 'DEPOSIT',
                amount: balance,
                description: 'Apertura de caja — Base inicial',
              },
            }
          : undefined,
    },
    include: {
      collector: { select: { id: true, name: true } },
      route: { select: { id: true, name: true } },
      movements: { orderBy: { createdAt: 'desc' } },
    },
  });

  res.status(201).json(created);
});

const movementSchema = z.object({
  type: z.enum(['EXPENSE', 'DEPOSIT', 'DISBURSEMENT', 'ADJUSTMENT']),
  amount: z.number().positive(),
  description: z.string().min(2),
});

router.post('/:id/movements', async (req, res) => {
  const parsed = movementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Movimiento de caja inválido' });
    return;
  }

  const box = await prisma.cashRegister.findUnique({ where: { id: String(req.params.id) } });
  if (!box) {
    res.status(404).json({ error: 'Caja no encontrada' });
    return;
  }
  if (box.status !== 'OPEN') {
    res.status(400).json({ error: 'No se pueden registrar movimientos en una caja cerrada' });
    return;
  }
  if (req.user!.role !== 'ADMIN' && box.collectorId !== req.user!.userId) {
    res.status(403).json({ error: 'No puedes modificar la caja de otro cobrador' });
    return;
  }

  const amt = roundMoney(parsed.data.amount);
  let totalExpenses = box.totalExpenses;
  let totalDisbursed = box.totalDisbursed;
  let openingBalance = box.openingBalance;

  if (parsed.data.type === 'EXPENSE') {
    totalExpenses = roundMoney(totalExpenses + amt);
  } else if (parsed.data.type === 'DISBURSEMENT') {
    totalDisbursed = roundMoney(totalDisbursed + amt);
  } else if (parsed.data.type === 'DEPOSIT') {
    openingBalance = roundMoney(openingBalance + amt);
  } else if (parsed.data.type === 'ADJUSTMENT') {
    totalExpenses = roundMoney(totalExpenses + amt);
  }

  const expectedBalance = roundMoney(
    openingBalance + box.totalCollected - totalDisbursed - totalExpenses
  );

  const updated = await prisma.cashRegister.update({
    where: { id: box.id },
    data: {
      openingBalance,
      totalExpenses,
      totalDisbursed,
      expectedBalance,
      movements: {
        create: {
          type: parsed.data.type,
          amount: amt,
          description: parsed.data.description,
        },
      },
    },
    include: {
      collector: { select: { id: true, name: true } },
      route: { select: { id: true, name: true } },
      movements: { orderBy: { createdAt: 'desc' } },
    },
  });

  res.json(updated);
});

const closeSchema = z.object({
  declaredBalance: z.number().min(0),
  notes: z.string().optional(),
});

router.post('/:id/close', async (req, res) => {
  const parsed = closeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Debes indicar el efectivo contado para cerrar la caja' });
    return;
  }

  const box = await prisma.cashRegister.findUnique({ where: { id: String(req.params.id) } });
  if (!box) {
    res.status(404).json({ error: 'Caja no encontrada' });
    return;
  }
  if (box.status !== 'OPEN') {
    res.status(400).json({ error: 'Esta caja ya está cerrada' });
    return;
  }
  if (req.user!.role !== 'ADMIN' && box.collectorId !== req.user!.userId) {
    res.status(403).json({ error: 'No autorizado para cerrar esta caja' });
    return;
  }

  const declared = roundMoney(parsed.data.declaredBalance);
  const difference = roundMoney(declared - box.expectedBalance);

  const updated = await prisma.cashRegister.update({
    where: { id: box.id },
    data: {
      declaredBalance: declared,
      difference,
      status: 'CLOSED',
      closedAt: new Date(),
      notes: parsed.data.notes ? `${box.notes ? box.notes + ' | ' : ''}${parsed.data.notes}` : box.notes,
    },
    include: {
      collector: { select: { id: true, name: true } },
      route: { select: { id: true, name: true } },
      movements: { orderBy: { createdAt: 'desc' } },
    },
  });

  res.json(updated);
});

router.post('/:id/approve', requireAdmin, async (req, res) => {
  const box = await prisma.cashRegister.findUnique({ where: { id: String(req.params.id) } });
  if (!box) {
    res.status(404).json({ error: 'Caja no encontrada' });
    return;
  }
  if (box.status !== 'CLOSED') {
    res.status(400).json({ error: 'Solo se pueden aprobar cajas en estado CERRADO' });
    return;
  }

  const updated = await prisma.cashRegister.update({
    where: { id: box.id },
    data: {
      status: 'APPROVED',
      approvedById: req.user!.userId,
      approvedAt: new Date(),
    },
    include: {
      collector: { select: { id: true, name: true } },
      route: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
    },
  });

  res.json(updated);
});

export default router;
