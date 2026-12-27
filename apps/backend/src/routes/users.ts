import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      active: true,
      createdAt: true,
      routes: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(users);
});

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'COBRADOR']),
  phone: z.string().optional(),
});

router.post('/', requireAdmin, async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de usuario inválidos', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
  });
  if (existing) {
    res.status(409).json({ error: 'Ya existe un usuario con este correo' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const created = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      passwordHash,
      role: parsed.data.role,
      phone: parsed.data.phone,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      active: true,
    },
  });

  res.status(201).json(created);
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const { name, phone, role, active, password } = req.body;
  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (phone !== undefined) data.phone = phone;
  if (role !== undefined) data.role = role;
  if (active !== undefined) data.active = Boolean(active);
  if (password && String(password).length >= 6) {
    data.passwordHash = await bcrypt.hash(String(password), 10);
  }

  const updated = await prisma.user.update({
    where: { id: String(req.params.id) },
    data,
    select: { id: true, name: true, email: true, role: true, phone: true, active: true },
  });
  res.json(updated);
});

export default router;
