import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import usersRoutes from './routes/users';
import routesRoutes from './routes/routes';
import clientsRoutes from './routes/clients';
import loansRoutes from './routes/loans';
import paymentsRoutes from './routes/payments';
import cashRegisterRoutes from './routes/cashRegister';
import dashboardRoutes from './routes/dashboard';
import reportsRoutes from './routes/reports';
import settingsRoutes from './routes/settings';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CrediRuta API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/routes', routesRoutes);
  app.use('/api/clients', clientsRoutes);
  app.use('/api/loans', loansRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/cash-registers', cashRegisterRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/settings', settingsRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Error interno del servidor', details: err.message });
  });

  return app;
}
