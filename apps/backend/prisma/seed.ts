import bcrypt from 'bcryptjs';
import { prisma } from '../src/prisma';
import { createLoanWithSchedule, getTodayISO, registerPayment, syncOverdueAndLateFees } from '../src/services/loanService';

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function seed() {
  console.log('Iniciando seed de CrediRuta...');

  // Settings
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

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log('La base de datos ya tiene datos sembrados. Omitiendo duplicados.');
    return;
  }

  const adminHash = await bcrypt.hash('admin123', 10);
  const collectorHash = await bcrypt.hash('cobrador123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Administrador General',
      email: 'admin@crediruta.com',
      passwordHash: adminHash,
      role: 'ADMIN',
      phone: '+57 300 000 0000',
    },
  });

  const cobrador1 = await prisma.user.create({
    data: {
      name: 'Carlos Mendoza',
      email: 'carlos@crediruta.com',
      passwordHash: collectorHash,
      role: 'COBRADOR',
      phone: '+57 310 555 0101',
    },
  });

  const cobrador2 = await prisma.user.create({
    data: {
      name: 'Laura Jiménez',
      email: 'laura@crediruta.com',
      passwordHash: collectorHash,
      role: 'COBRADOR',
      phone: '+57 315 555 0202',
    },
  });

  const rutaNorte = await prisma.route.create({
    data: {
      name: 'Ruta Norte - Comercio',
      zone: 'Zona Norte y Mercado Central',
      description: 'Comerciantes y tiendas de abarrotes de la avenida principal',
      collectorId: cobrador1.id,
    },
  });

  const rutaSur = await prisma.route.create({
    data: {
      name: 'Ruta Sur - Residencial',
      zone: 'Barrios del Sur y Talleres',
      description: 'Microempresarios, talleres mecánicos y vendedores ambulantes',
      collectorId: cobrador2.id,
    },
  });

  const clientsData = [
    {
      fullName: 'María Fernanda Gómez',
      documentId: '1020304001',
      phone: '3104441001',
      address: 'Calle 12 # 4-25, Local 3',
      referenceNotes: 'Tienda La Esquina, paga en las mañanas',
      routeId: rutaNorte.id,
      routeOrder: 1,
      creditLimit: 5000,
    },
    {
      fullName: 'José Alberto Ramírez',
      documentId: '1020304002',
      phone: '3104441002',
      address: 'Av. Principal # 18-90',
      referenceNotes: 'Ferretería El Maestro',
      routeId: rutaNorte.id,
      routeOrder: 2,
      creditLimit: 8000,
    },
    {
      fullName: 'Lucía Herrera Castro',
      documentId: '1020304003',
      phone: '3104441003',
      address: 'Mercado Central Puesto 42',
      referenceNotes: 'Venta de frutas y verduras',
      routeId: rutaNorte.id,
      routeOrder: 3,
      creditLimit: 3500,
    },
    {
      fullName: 'Pedro Antonio Morales',
      documentId: '1020304004',
      phone: '3154442001',
      address: 'Carrera 8 Sur # 22-11',
      referenceNotes: 'Taller de motos Los Amigos',
      routeId: rutaSur.id,
      routeOrder: 1,
      creditLimit: 6000,
    },
    {
      fullName: 'Ana Sofía Delgado',
      documentId: '1020304005',
      phone: '3154442002',
      address: 'Calle 30 Sur # 11-08',
      referenceNotes: 'Salón de belleza Glamour',
      routeId: rutaSur.id,
      routeOrder: 2,
      creditLimit: 4500,
    },
  ];

  const clients = [];
  for (const c of clientsData) {
    clients.push(await prisma.client.create({ data: c }));
  }

  // Abrir caja diaria para Carlos (cobrador 1)
  const today = getTodayISO();
  const boxCarlos = await prisma.cashRegister.create({
    data: {
      date: today,
      collectorId: cobrador1.id,
      routeId: rutaNorte.id,
      openingBalance: 1500,
      expectedBalance: 1500,
      status: 'OPEN',
      notes: 'Base inicial entregada en oficina',
      movements: {
        create: {
          type: 'DEPOSIT',
          amount: 1500,
          description: 'Base inicial del día',
        },
      },
    },
  });

  // Crear préstamos variados (algunos al día, algunos con retraso para mostrar mora real)
  const loan1 = await createLoanWithSchedule({
    clientId: clients[0].id,
    routeId: rutaNorte.id,
    createdById: admin.id,
    principal: 1000,
    interestRate: 20,
    interestType: 'SIMPLE',
    frequency: 'DAILY',
    termCount: 20,
    lateFeeType: 'PERCENT_DAILY',
    lateFeeValue: 1.5,
    graceDays: 1,
    skipSundays: true,
    startDate: daysAgoISO(6),
    notes: 'Capital de trabajo tienda',
    deductFromCashRegister: false,
  });

  // Registrar 4 pagos al préstamo 1 (al día)
  await registerPayment({
    loanId: loan1.id,
    collectorId: cobrador1.id,
    amount: 240,
    paymentMethod: 'CASH',
    notes: 'Abono acumulado 4 cuotas',
  });

  // Préstamo 2 en mora (inició hace 10 días, solo pagó 1 cuota)
  const loan2 = await createLoanWithSchedule({
    clientId: clients[1].id,
    routeId: rutaNorte.id,
    createdById: admin.id,
    principal: 2000,
    interestRate: 20,
    interestType: 'SIMPLE',
    frequency: 'DAILY',
    termCount: 24,
    lateFeeType: 'PERCENT_DAILY',
    lateFeeValue: 2,
    graceDays: 0,
    skipSundays: true,
    startDate: daysAgoISO(10),
    notes: 'Compra de mercancía ferretería',
    deductFromCashRegister: false,
  });

  await registerPayment({
    loanId: loan2.id,
    collectorId: cobrador1.id,
    amount: 100,
    paymentMethod: 'CASH',
    notes: 'Primera cuota',
  });

  // Préstamo 3 semanal con mora fija
  await createLoanWithSchedule({
    clientId: clients[2].id,
    routeId: rutaNorte.id,
    createdById: admin.id,
    principal: 800,
    interestRate: 15,
    interestType: 'SIMPLE',
    frequency: 'WEEKLY',
    termCount: 8,
    lateFeeType: 'FIXED_DAILY',
    lateFeeValue: 5,
    graceDays: 0,
    skipSundays: true,
    startDate: daysAgoISO(18),
    notes: 'Préstamo semanal mercado',
    deductFromCashRegister: false,
  });

  // Préstamo 4 Sistema Francés quincenal (Ruta Sur)
  const loan4 = await createLoanWithSchedule({
    clientId: clients[3].id,
    routeId: rutaSur.id,
    createdById: admin.id,
    principal: 3000,
    interestRate: 8,
    interestType: 'FRANCES',
    frequency: 'BIWEEKLY',
    termCount: 6,
    lateFeeType: 'PERCENT_INSTALLMENT',
    lateFeeValue: 5,
    graceDays: 1,
    skipSundays: false,
    startDate: daysAgoISO(20),
    notes: 'Herramientas taller',
    deductFromCashRegister: false,
  });

  await registerPayment({
    loanId: loan4.id,
    collectorId: cobrador2.id,
    amount: loan4.installmentAmount,
    paymentMethod: 'TRANSFER',
    notes: 'Transferencia cuota 1',
  });

  // Préstamo 5 reciente en Ruta Sur
  await createLoanWithSchedule({
    clientId: clients[4].id,
    routeId: rutaSur.id,
    createdById: admin.id,
    principal: 1500,
    interestRate: 18,
    interestType: 'SIMPLE',
    frequency: 'DAILY',
    termCount: 20,
    lateFeeType: 'PERCENT_DAILY',
    lateFeeValue: 1,
    graceDays: 1,
    skipSundays: true,
    startDate: daysAgoISO(2),
    notes: 'Insumos salón',
    deductFromCashRegister: false,
  });

  // Registrar un gasto de gasolina en la caja de Carlos
  const updatedBox = await prisma.cashRegister.findUnique({ where: { id: boxCarlos.id } });
  if (updatedBox) {
    await prisma.cashRegister.update({
      where: { id: updatedBox.id },
      data: {
        totalExpenses: 25,
        expectedBalance: updatedBox.expectedBalance - 25,
        movements: {
          create: {
            type: 'EXPENSE',
            amount: 25,
            description: 'Combustible motocicleta ruta norte',
          },
        },
      },
    });
  }

  await syncOverdueAndLateFees();
  console.log('Seed completado con éxito.');
  console.log('Credenciales demo:');
  console.log('  Admin:    admin@crediruta.com / admin123');
  console.log('  Cobrador: carlos@crediruta.com / cobrador123');
  console.log('  Cobrador: laura@crediruta.com / cobrador123');
}

seed()
  .catch((err) => {
    console.error('Error en seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
