import ExcelJS from 'exceljs';
import { prisma } from '../prisma';
import { getTodayISO, syncOverdueAndLateFees } from './loanService';

export interface ReportFilter {
  startDate?: string;
  endDate?: string;
  routeId?: string;
  collectorId?: string;
}

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF0F172A' }, // Slate 900
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1E293B' },
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE2E8F0' },
};

const ALERT_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFEE2E2' },
};

function styleTitleBanner(sheet: ExcelJS.Worksheet, title: string, subtitle: string, colCount: number) {
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = HEADER_FILL;
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 28;

  sheet.mergeCells(2, 1, 2, colCount);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFCBD5E1' } };
  subCell.fill = SUBHEADER_FILL;
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 20;

  sheet.addRow([]);
}

function styleTableHeader(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1D4ED8' }, // Blue 700
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function autoWidthColumns(sheet: ExcelJS.Worksheet) {
  sheet.columns.forEach((col) => {
    let maxLen = 12;
    col.eachCell?.({ includeEmpty: false }, (cell, rowNum) => {
      if (rowNum <= 2) return;
      const val = cell.value ? String(cell.value) : '';
      maxLen = Math.max(maxLen, Math.min(val.length + 4, 38));
    });
    col.width = maxLen;
  });
}

async function getCurrencyFormat(): Promise<{ companyName: string; currencyFmt: string }> {
  const settings = await prisma.appSetting.findUnique({ where: { id: 'default' } });
  const sym = settings?.currencySymbol || '$';
  return {
    companyName: settings?.companyName || 'CrediRuta Finanzas',
    currencyFmt: `"${sym}"#,##0.00`,
  };
}

async function addPortfolioSheet(workbook: ExcelJS.Workbook, filter: ReportFilter) {
  const { companyName, currencyFmt } = await getCurrencyFormat();
  const sheet = workbook.addWorksheet('Cartera de Préstamos');
  const headers = [
    'Código',
    'Cliente',
    'Documento',
    'Teléfono',
    'Ruta',
    'Cobrador',
    'Capital',
    'Tasa %',
    'Tipo Interés',
    'Frecuencia',
    'Cuotas',
    'Interés Total',
    'Total a Pagar',
    'Pagado',
    'Saldo Pendiente',
    'Estado',
    'Fecha Inicio',
    'Fecha Fin',
  ];

  styleTitleBanner(
    sheet,
    `${companyName} — Cartera General de Préstamos`,
    `Generado el ${getTodayISO()}`,
    headers.length
  );

  const headerRow = sheet.addRow(headers);
  styleTableHeader(headerRow);

  const loans = await prisma.loan.findMany({
    where: {
      ...(filter.routeId ? { routeId: filter.routeId } : {}),
      ...(filter.startDate || filter.endDate
        ? {
            startDate: {
              ...(filter.startDate ? { gte: filter.startDate } : {}),
              ...(filter.endDate ? { lte: filter.endDate } : {}),
            },
          }
        : {}),
    },
    include: {
      client: true,
      route: { include: { collector: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  let sumPrincipal = 0;
  let sumInterest = 0;
  let sumTotal = 0;
  let sumPaid = 0;
  let sumRemaining = 0;

  for (const l of loans) {
    sumPrincipal += l.principal;
    sumInterest += l.totalInterest;
    sumTotal += l.totalAmount;
    sumPaid += l.paidAmount;
    sumRemaining += l.remainingAmount;

    const row = sheet.addRow([
      l.code,
      l.client.fullName,
      l.client.documentId,
      l.client.phone,
      l.route?.name ?? 'Sin ruta',
      l.route?.collector?.name ?? 'Sin asignar',
      l.principal,
      l.interestRate,
      l.interestType,
      l.frequency,
      l.termCount,
      l.totalInterest,
      l.totalAmount,
      l.paidAmount,
      l.remainingAmount,
      l.status,
      l.startDate,
      l.endDate,
    ]);

    [7, 12, 13, 14, 15].forEach((idx) => {
      row.getCell(idx).numFmt = currencyFmt;
    });
    if (l.status === 'OVERDUE' || l.status === 'DEFAULTED') {
      row.getCell(16).fill = ALERT_FILL;
      row.getCell(16).font = { bold: true, color: { argb: 'FFB91C1C' } };
    }
  }

  const totalRow = sheet.addRow([
    'TOTALES',
    `${loans.length} préstamos`,
    '',
    '',
    '',
    '',
    sumPrincipal,
    '',
    '',
    '',
    '',
    sumInterest,
    sumTotal,
    sumPaid,
    sumRemaining,
    '',
    '',
    '',
  ]);
  totalRow.eachCell((cell, colNumber) => {
    cell.fill = TOTAL_FILL;
    cell.font = { bold: true };
    if ([7, 12, 13, 14, 15].includes(colNumber)) {
      cell.numFmt = currencyFmt;
    }
  });

  sheet.autoFilter = { from: 'A4', to: `R${4 + loans.length}` };
  autoWidthColumns(sheet);
}

async function addPaymentsSheet(workbook: ExcelJS.Workbook, filter: ReportFilter) {
  const { companyName, currencyFmt } = await getCurrencyFormat();
  const sheet = workbook.addWorksheet('Historial de Cobros');
  const headers = [
    'Recibo',
    'Fecha / Hora',
    'Préstamo',
    'Cliente',
    'Ruta',
    'Cobrador',
    'Método',
    'Monto Total',
    'Aplicado a Mora',
    'Aplicado a Interés',
    'Aplicado a Capital',
    'Notas',
  ];

  styleTitleBanner(
    sheet,
    `${companyName} — Reporte de Cobros y Recaudos`,
    `Generado el ${getTodayISO()} | Rango: ${filter.startDate || 'Inicio'} a ${filter.endDate || 'Hoy'}`,
    headers.length
  );

  styleTableHeader(sheet.addRow(headers));

  const payments = await prisma.payment.findMany({
    where: {
      ...(filter.collectorId ? { collectorId: filter.collectorId } : {}),
      ...(filter.routeId ? { loan: { routeId: filter.routeId } } : {}),
      ...(filter.startDate || filter.endDate
        ? {
            paidAt: {
              ...(filter.startDate ? { gte: new Date(`${filter.startDate}T00:00:00.000Z`) } : {}),
              ...(filter.endDate ? { lte: new Date(`${filter.endDate}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
    },
    include: {
      client: true,
      loan: { include: { route: true } },
      collector: true,
    },
    orderBy: { paidAt: 'desc' },
  });

  let sumAmount = 0;
  let sumLate = 0;
  let sumInt = 0;
  let sumPrin = 0;

  for (const p of payments) {
    sumAmount += p.amount;
    sumLate += p.appliedToLateFee;
    sumInt += p.appliedToInterest;
    sumPrin += p.appliedToPrincipal;

    const row = sheet.addRow([
      p.receiptNumber,
      p.paidAt.toISOString().replace('T', ' ').slice(0, 16),
      p.loan.code,
      p.client.fullName,
      p.loan.route?.name ?? 'Sin ruta',
      p.collector.name,
      p.paymentMethod,
      p.amount,
      p.appliedToLateFee,
      p.appliedToInterest,
      p.appliedToPrincipal,
      p.notes ?? '',
    ]);
    [8, 9, 10, 11].forEach((idx) => {
      row.getCell(idx).numFmt = currencyFmt;
    });
  }

  const totalRow = sheet.addRow([
    'TOTALES',
    `${payments.length} cobros`,
    '',
    '',
    '',
    '',
    '',
    sumAmount,
    sumLate,
    sumInt,
    sumPrin,
    '',
  ]);
  totalRow.eachCell((cell, colNumber) => {
    cell.fill = TOTAL_FILL;
    cell.font = { bold: true };
    if ([8, 9, 10, 11].includes(colNumber)) {
      cell.numFmt = currencyFmt;
    }
  });

  sheet.autoFilter = { from: 'A4', to: `L${4 + payments.length}` };
  autoWidthColumns(sheet);
}

async function addOverdueSheet(workbook: ExcelJS.Workbook, filter: ReportFilter) {
  await syncOverdueAndLateFees();
  const { companyName, currencyFmt } = await getCurrencyFormat();
  const today = getTodayISO();
  const sheet = workbook.addWorksheet('Clientes en Mora');
  const headers = [
    'Préstamo',
    'Cliente',
    'Teléfono',
    'Dirección',
    'Ruta',
    'Cobrador',
    'Cuota #',
    'Fecha Vencimiento',
    'Días Atraso',
    'Saldo Cuota',
    'Mora Pendiente',
    'Total a Cobrar',
  ];

  styleTitleBanner(
    sheet,
    `${companyName} — Reporte de Clientes con Retrasos (Mora)`,
    `Corte al ${today}`,
    headers.length
  );

  styleTableHeader(sheet.addRow(headers));

  const overdueInstallments = await prisma.installment.findMany({
    where: {
      status: 'OVERDUE',
      loan: {
        status: { in: ['OVERDUE', 'ACTIVE', 'DEFAULTED'] },
        ...(filter.routeId ? { routeId: filter.routeId } : {}),
      },
    },
    include: {
      loan: {
        include: {
          client: true,
          route: { include: { collector: true } },
        },
      },
    },
    orderBy: { dueDate: 'asc' },
  });

  let sumQuota = 0;
  let sumLate = 0;
  let sumTotal = 0;

  for (const inst of overdueInstallments) {
    const dueMs = new Date(`${inst.dueDate}T00:00:00Z`).getTime();
    const todayMs = new Date(`${today}T00:00:00Z`).getTime();
    const daysLate = Math.max(0, Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24)));
    const pendingQuota = Math.max(0, inst.totalAmount - inst.paidAmount);
    const pendingLate = Math.max(0, inst.lateFeeAmount - inst.lateFeePaid);
    const totalDue = pendingQuota + pendingLate;

    sumQuota += pendingQuota;
    sumLate += pendingLate;
    sumTotal += totalDue;

    const row = sheet.addRow([
      inst.loan.code,
      inst.loan.client.fullName,
      inst.loan.client.phone,
      inst.loan.client.address,
      inst.loan.route?.name ?? 'Sin ruta',
      inst.loan.route?.collector?.name ?? 'Sin asignar',
      inst.number,
      inst.dueDate,
      daysLate,
      pendingQuota,
      pendingLate,
      totalDue,
    ]);
    [10, 11, 12].forEach((idx) => {
      row.getCell(idx).numFmt = currencyFmt;
    });
    row.getCell(9).fill = ALERT_FILL;
    row.getCell(9).font = { bold: true, color: { argb: 'FFB91C1C' } };
  }

  const totalRow = sheet.addRow([
    'TOTAL MORA',
    `${overdueInstallments.length} cuotas vencidas`,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    sumQuota,
    sumLate,
    sumTotal,
  ]);
  totalRow.eachCell((cell, colNumber) => {
    cell.fill = TOTAL_FILL;
    cell.font = { bold: true };
    if ([10, 11, 12].includes(colNumber)) {
      cell.numFmt = currencyFmt;
    }
  });

  sheet.autoFilter = { from: 'A4', to: `L${4 + overdueInstallments.length}` };
  autoWidthColumns(sheet);
}

async function addCashRegisterSheet(workbook: ExcelJS.Workbook, filter: ReportFilter) {
  const { companyName, currencyFmt } = await getCurrencyFormat();
  const sheet = workbook.addWorksheet('Control de Cajas');
  const headers = [
    'Fecha',
    'Cobrador',
    'Ruta',
    'Base Inicial',
    'Total Recaudado',
    'Préstamos Entregados',
    'Gastos Ruta',
    'Saldo Esperado',
    'Saldo Declarado',
    'Diferencia',
    'Estado',
    'Observaciones',
  ];

  styleTitleBanner(
    sheet,
    `${companyName} — Control y Cuadre de Cajas Diarias`,
    `Generado el ${getTodayISO()}`,
    headers.length
  );

  styleTableHeader(sheet.addRow(headers));

  const registers = await prisma.cashRegister.findMany({
    where: {
      ...(filter.collectorId ? { collectorId: filter.collectorId } : {}),
      ...(filter.routeId ? { routeId: filter.routeId } : {}),
      ...(filter.startDate || filter.endDate
        ? {
            date: {
              ...(filter.startDate ? { gte: filter.startDate } : {}),
              ...(filter.endDate ? { lte: filter.endDate } : {}),
            },
          }
        : {}),
    },
    include: {
      collector: true,
      route: true,
    },
    orderBy: { date: 'desc' },
  });

  let sumBase = 0;
  let sumCol = 0;
  let sumDis = 0;
  let sumExp = 0;
  let sumExpected = 0;

  for (const r of registers) {
    sumBase += r.openingBalance;
    sumCol += r.totalCollected;
    sumDis += r.totalDisbursed;
    sumExp += r.totalExpenses;
    sumExpected += r.expectedBalance;

    const row = sheet.addRow([
      r.date,
      r.collector.name,
      r.route?.name ?? 'General',
      r.openingBalance,
      r.totalCollected,
      r.totalDisbursed,
      r.totalExpenses,
      r.expectedBalance,
      r.declaredBalance ?? '',
      r.difference ?? '',
      r.status,
      r.notes ?? '',
    ]);
    [4, 5, 6, 7, 8, 9, 10].forEach((idx) => {
      if (typeof row.getCell(idx).value === 'number') {
        row.getCell(idx).numFmt = currencyFmt;
      }
    });
  }

  const totalRow = sheet.addRow([
    'TOTALES',
    `${registers.length} cajas`,
    '',
    sumBase,
    sumCol,
    sumDis,
    sumExp,
    sumExpected,
    '',
    '',
    '',
    '',
  ]);
  totalRow.eachCell((cell, colNumber) => {
    cell.fill = TOTAL_FILL;
    cell.font = { bold: true };
    if ([4, 5, 6, 7, 8].includes(colNumber)) {
      cell.numFmt = currencyFmt;
    }
  });

  sheet.autoFilter = { from: 'A4', to: `L${4 + registers.length}` };
  autoWidthColumns(sheet);
}

export async function generateExcelReport(
  type: 'portfolio' | 'payments' | 'overdue' | 'cash' | 'full',
  filter: ReportFilter
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CrediRuta Admin';
  workbook.created = new Date();

  if (type === 'portfolio' || type === 'full') {
    await addPortfolioSheet(workbook, filter);
  }
  if (type === 'payments' || type === 'full') {
    await addPaymentsSheet(workbook, filter);
  }
  if (type === 'overdue' || type === 'full') {
    await addOverdueSheet(workbook, filter);
  }
  if (type === 'cash' || type === 'full') {
    await addCashRegisterSheet(workbook, filter);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
