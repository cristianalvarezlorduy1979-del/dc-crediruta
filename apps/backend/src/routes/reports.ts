import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { generateExcelReport } from '../services/excelService';
import { getTodayISO } from '../services/loanService';

const router = Router();
router.use(requireAuth);
router.use(requireAdmin);

const validTypes = new Set(['portfolio', 'payments', 'overdue', 'cash', 'full']);

router.get('/excel/:type', async (req, res) => {
  const reportType = req.params.type as 'portfolio' | 'payments' | 'overdue' | 'cash' | 'full';
  if (!validTypes.has(reportType)) {
    res.status(400).json({ error: 'Tipo de reporte inválido. Use: portfolio, payments, overdue, cash o full' });
    return;
  }

  const filter = {
    startDate: typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined,
    routeId: typeof req.query.routeId === 'string' && req.query.routeId ? req.query.routeId : undefined,
    collectorId:
      typeof req.query.collectorId === 'string' && req.query.collectorId ? req.query.collectorId : undefined,
  };

  try {
    const buffer = await generateExcelReport(reportType, filter);
    const filename = `CrediRuta_${reportType}_${getTodayISO()}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: 'Error generando el reporte Excel', details: (err as Error).message });
  }
});

export default router;
