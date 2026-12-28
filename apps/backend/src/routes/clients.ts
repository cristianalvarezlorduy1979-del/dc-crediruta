import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId : undefined;
  const isCollector = req.user!.role === 'COBRADOR';

  const clients = await prisma.client.findMany({
    where: {
      ...(routeId ? { routeId } : {}),
      ...(isCollector && !routeId ? { route: { collectorId: req.user!.userId } } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search } },
              { documentId: { contains: search } },
              { phone: { contains: search } },
              { address: { contains: search } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      fullName: true,
      documentId: true,
      phone: true,
      address: true,
      referenceNotes: true,
      latitude: true,
      longitude: true,
      routeId: true,
      routeOrder: true,
      creditLimit: true,
      blocked: true,
      createdAt: true,
      housePhoto: true,
      idFrontPhoto: true,
      idBackPhoto: true,
      route: { select: { id: true, name: true, collector: { select: { id: true, name: true } } } },
      loans: {
        select: { id: true, code: true, principal: true, remainingAmount: true, status: true },
      },
    },
    orderBy: [{ routeOrder: 'asc' }, { fullName: 'asc' }],
  });

  // No devolver las cadenas base64 pesadas en el listado general; devolver indicadores booleanos
  const lightweight = clients.map(({ housePhoto, idFrontPhoto, idBackPhoto, ...rest }) => ({
    ...rest,
    hasHousePhoto: Boolean(housePhoto),
    hasIdFrontPhoto: Boolean(idFrontPhoto),
    hasIdBackPhoto: Boolean(idBackPhoto),
  }));

  res.json(lightweight);
});

router.get('/:id', async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: String(req.params.id) },
    include: {
      route: { include: { collector: { select: { id: true, name: true } } } },
      loans: {
        include: { installments: { orderBy: { number: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      },
      payments: {
        orderBy: { paidAt: 'desc' },
        take: 20,
      },
    },
  });
  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado' });
    return;
  }
  res.json(client);
});

const photoDataSchema = z
  .string()
  .min(30, 'La fotografía es obligatoria')
  .refine((val) => val.startsWith('data:image/'), 'Formato de imagen inválido');

const clientSchema = z.object({
  fullName: z.string().min(2),
  documentId: z.string().min(3),
  phone: z.string().min(5),
  address: z.string().min(3),
  referenceNotes: z.string().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  housePhoto: photoDataSchema,
  idFrontPhoto: photoDataSchema,
  idBackPhoto: photoDataSchema,
  routeId: z.string().nullable().optional(),
  routeOrder: z.number().int().min(0).optional(),
  creditLimit: z.number().positive().optional(),
});

router.post('/', async (req, res) => {
  const parsed = clientSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    if (fieldErrors.housePhoto || fieldErrors.idFrontPhoto || fieldErrors.idBackPhoto) {
      res.status(400).json({
        error:
          'Es obligatorio adjuntar la foto de la casa y las fotos de la cédula por ambos lados.',
        details: parsed.error.flatten(),
      });
      return;
    }
    res.status(400).json({ error: 'Datos de cliente inválidos', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.client.findUnique({
    where: { documentId: parsed.data.documentId },
  });
  if (existing) {
    res.status(409).json({ error: 'Ya existe un cliente con ese número de documento' });
    return;
  }

  let routeOrder = parsed.data.routeOrder;
  if (routeOrder === undefined && parsed.data.routeId) {
    const countInRoute = await prisma.client.count({ where: { routeId: parsed.data.routeId } });
    routeOrder = countInRoute + 1;
  }

  const created = await prisma.client.create({
    data: {
      fullName: parsed.data.fullName,
      documentId: parsed.data.documentId,
      phone: parsed.data.phone,
      address: parsed.data.address,
      referenceNotes: parsed.data.referenceNotes,
      latitude: parsed.data.latitude ?? null,
      longitude: parsed.data.longitude ?? null,
      housePhoto: parsed.data.housePhoto,
      idFrontPhoto: parsed.data.idFrontPhoto,
      idBackPhoto: parsed.data.idBackPhoto,
      routeId: parsed.data.routeId || null,
      routeOrder: routeOrder ?? 0,
      creditLimit: parsed.data.creditLimit ?? 5000,
    },
    include: { route: { select: { id: true, name: true } } },
  });

  res.status(201).json({
    ...created,
    housePhoto: undefined,
    idFrontPhoto: undefined,
    idBackPhoto: undefined,
    hasHousePhoto: true,
    hasIdFrontPhoto: true,
    hasIdBackPhoto: true,
  });
});

router.patch('/:id', async (req, res) => {
  const {
    fullName,
    documentId,
    phone,
    address,
    referenceNotes,
    latitude,
    longitude,
    housePhoto,
    idFrontPhoto,
    idBackPhoto,
    routeId,
    routeOrder,
    creditLimit,
    blocked,
  } = req.body;

  const updated = await prisma.client.update({
    where: { id: String(req.params.id) },
    data: {
      ...(fullName !== undefined ? { fullName } : {}),
      ...(documentId !== undefined ? { documentId } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(address !== undefined ? { address } : {}),
      ...(referenceNotes !== undefined ? { referenceNotes } : {}),
      ...(latitude !== undefined ? { latitude: latitude === null ? null : Number(latitude) } : {}),
      ...(longitude !== undefined ? { longitude: longitude === null ? null : Number(longitude) } : {}),
      ...(housePhoto !== undefined ? { housePhoto } : {}),
      ...(idFrontPhoto !== undefined ? { idFrontPhoto } : {}),
      ...(idBackPhoto !== undefined ? { idBackPhoto } : {}),
      ...(routeId !== undefined ? { routeId: routeId || null } : {}),
      ...(routeOrder !== undefined ? { routeOrder: Number(routeOrder) } : {}),
      ...(creditLimit !== undefined ? { creditLimit: Number(creditLimit) } : {}),
      ...(blocked !== undefined ? { blocked: Boolean(blocked) } : {}),
    },
    include: { route: { select: { id: true, name: true } } },
  });

  res.json({
    ...updated,
    housePhoto: undefined,
    idFrontPhoto: undefined,
    idBackPhoto: undefined,
    hasHousePhoto: Boolean(updated.housePhoto),
    hasIdFrontPhoto: Boolean(updated.idFrontPhoto),
    hasIdBackPhoto: Boolean(updated.idBackPhoto),
  });
});

export default router;
