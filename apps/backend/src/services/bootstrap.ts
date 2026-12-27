import bcrypt from 'bcryptjs';
import { prisma } from '../prisma';

/**
 * Garantiza que exista configuración base y al menos un usuario administrador
 * al iniciar el servidor por primera vez (ideal para despliegues en Coolify/Docker).
 */
export async function ensureBootstrapData(): Promise<void> {
  await prisma.appSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      companyName: 'CrediRuta Finanzas',
      currencySymbol: '$',
      currencyCode: 'USD',
      defaultInterestRate: 20,
      defaultInterestType: 'SIMPLE',
      defaultLateFeeType: 'PERCENT_DAILY',
      defaultLateFeeValue: 1,
      defaultGraceDays: 1,
    },
  });

  const userCount = await prisma.user.count();
  if (userCount === 0) {
    const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@crediruta.com').toLowerCase();
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'admin123';
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    await prisma.user.create({
      data: {
        name: 'Administrador General',
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
      },
    });
    console.log(`Usuario administrador inicial creado automáticamente: ${adminEmail}`);
  }
}
