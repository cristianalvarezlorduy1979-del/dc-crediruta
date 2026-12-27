import { Router } from 'express';
import { prisma } from '../prisma';
import { requireAdmin, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', async (_req, res) => {
  const settings = await prisma.appSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });
  res.json(settings);
});

router.put('/', requireAdmin, async (req, res) => {
  const {
    companyName,
    currencySymbol,
    currencyCode,
    defaultInterestRate,
    defaultInterestType,
    defaultLateFeeType,
    defaultLateFeeValue,
    defaultGraceDays,
  } = req.body;

  const updated = await prisma.appSetting.upsert({
    where: { id: 'default' },
    update: {
      ...(companyName !== undefined ? { companyName } : {}),
      ...(currencySymbol !== undefined ? { currencySymbol } : {}),
      ...(currencyCode !== undefined ? { currencyCode } : {}),
      ...(defaultInterestRate !== undefined ? { defaultInterestRate: Number(defaultInterestRate) } : {}),
      ...(defaultInterestType !== undefined ? { defaultInterestType } : {}),
      ...(defaultLateFeeType !== undefined ? { defaultLateFeeType } : {}),
      ...(defaultLateFeeValue !== undefined ? { defaultLateFeeValue: Number(defaultLateFeeValue) } : {}),
      ...(defaultGraceDays !== undefined ? { defaultGraceDays: Number(defaultGraceDays) } : {}),
    },
    create: { id: 'default' },
  });

  res.json(updated);
});

export default router;
