import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { requireAuth } from '../middleware/auth';
import { registerPayment } from '../services/loanService';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const loanId = typeof req.query.loanId === 'string' ? req.query.loanId : undefined;
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId : undefined;
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
  const isCollector = req.user!.role === 'COBRADOR';

  const payments = await prisma.payment.findMany({
    where: {
      ...(loanId ? { loanId } : {}),
      ...(routeId ? { loan: { routeId } } : {}),
      ...(isCollector ? { collectorId: req.user!.userId } : {}),
      ...(startDate || endDate
        ? {
            paidAt: {
              ...(startDate ? { gte: new Date(`${startDate}T00:00:00.000Z`) } : {}),
              ...(endDate ? { lte: new Date(`${endDate}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
    },
    include: {
      client: { select: { id: true, fullName: true, phone: true } },
      loan: { select: { id: true, code: true, route: { select: { id: true, name: true } } } },
      collector: { select: { id: true, name: true } },
    },
    orderBy: { paidAt: 'desc' },
    take: 200,
  });

  res.json(payments);
});

const createPaymentSchema = z.object({
  loanId: z.string().min(1),
  installmentId: z.string().optional(),
  amount: z.number().positive(),
  paymentMethod: z.enum(['CASH', 'TRANSFER', 'OTHER']).optional(),
  notes: z.string().optional(),
});

router.post('/', async (req, res) => {
  const parsed = createPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de pago inválidos', details: parsed.error.flatten() });
    return;
  }

  try {
    const payment = await registerPayment({
      ...parsed.data,
      collectorId: req.user!.userId,
    });
    res.status(201).json(payment);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
