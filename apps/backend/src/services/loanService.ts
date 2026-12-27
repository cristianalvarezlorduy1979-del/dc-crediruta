import {
  calculateLateFee,
  InterestType,
  LateFeeType,
  PaymentFrequency,
  roundMoney,
  simulateLoan,
} from '@crediruta/shared';
import { prisma } from '../prisma';

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Recalcula estado de cuotas vencidas, días de retraso y mora acumulada en todos los préstamos activos/en mora.
 */
export async function syncOverdueAndLateFees(referenceDate = getTodayISO()): Promise<void> {
  const loans = await prisma.loan.findMany({
    where: {
      status: { in: ['ACTIVE', 'OVERDUE'] },
    },
    include: {
      installments: {
        orderBy: { number: 'asc' },
      },
    },
  });

  for (const loan of loans) {
    let hasOverdue = false;
    let allPaid = true;

    for (const inst of loan.installments) {
      const pendingBase = roundMoney(Math.max(0, inst.totalAmount - inst.paidAmount));
      if (inst.status === 'PAID' && pendingBase <= 0.009) {
        continue;
      }

      allPaid = false;

      if (inst.dueDate < referenceDate && pendingBase > 0.009) {
        hasOverdue = true;
        let newLateFee = inst.lateFeeAmount;

        if (!inst.lateFeeWaived) {
          const calc = calculateLateFee({
            dueDate: inst.dueDate,
            referenceDate,
            pendingAmount: pendingBase,
            lateFeeType: loan.lateFeeType as LateFeeType,
            lateFeeValue: loan.lateFeeValue,
            graceDays: loan.graceDays,
          });
          newLateFee = Math.max(inst.lateFeePaid, calc.lateFee);
        } else {
          newLateFee = inst.lateFeePaid;
        }

        if (inst.status !== 'OVERDUE' || Math.abs(inst.lateFeeAmount - newLateFee) > 0.009) {
          await prisma.installment.update({
            where: { id: inst.id },
            data: {
              status: 'OVERDUE',
              lateFeeAmount: newLateFee,
            },
          });
        }
      }
    }

    const desiredStatus = allPaid ? 'PAID' : hasOverdue ? 'OVERDUE' : 'ACTIVE';
    if (loan.status !== desiredStatus) {
      await prisma.loan.update({
        where: { id: loan.id },
        data: { status: desiredStatus },
      });
    }
  }
}

export interface CreateLoanParams {
  clientId: string;
  routeId?: string | null;
  createdById: string;
  principal: number;
  interestRate: number;
  interestType: InterestType;
  frequency: PaymentFrequency;
  termCount: number;
  lateFeeType: LateFeeType;
  lateFeeValue: number;
  graceDays?: number;
  skipSundays?: boolean;
  startDate: string;
  notes?: string;
  deductFromCashRegister?: boolean;
}

export async function createLoanWithSchedule(params: CreateLoanParams) {
  const client = await prisma.client.findUnique({ where: { id: params.clientId } });
  if (!client) {
    throw new Error('Cliente no encontrado');
  }
  if (client.blocked) {
    throw new Error('El cliente se encuentra bloqueado para nuevos préstamos');
  }

  const simulation = simulateLoan({
    principal: params.principal,
    interestRate: params.interestRate,
    interestType: params.interestType,
    frequency: params.frequency,
    termCount: params.termCount,
    startDate: params.startDate,
    skipSundays: params.skipSundays ?? true,
  });

  const count = await prisma.loan.count();
  const year = new Date().getFullYear();
  const code = `PR-${year}-${String(count + 1).padStart(4, '0')}`;
  const endDate =
    simulation.installments[simulation.installments.length - 1]?.dueDate ?? params.startDate;

  const loan = await prisma.loan.create({
    data: {
      code,
      clientId: params.clientId,
      routeId: params.routeId ?? client.routeId,
      createdById: params.createdById,
      principal: simulation.principal,
      interestRate: params.interestRate,
      interestType: params.interestType,
      frequency: params.frequency,
      termCount: params.termCount,
      totalInterest: simulation.totalInterest,
      totalAmount: simulation.totalAmount,
      installmentAmount: simulation.installmentAmount,
      paidAmount: 0,
      remainingAmount: simulation.totalAmount,
      lateFeeType: params.lateFeeType,
      lateFeeValue: params.lateFeeValue,
      graceDays: params.graceDays ?? 0,
      skipSundays: params.skipSundays ?? true,
      startDate: params.startDate,
      endDate,
      status: 'ACTIVE',
      notes: params.notes,
      installments: {
        create: simulation.installments.map((inst) => ({
          number: inst.number,
          dueDate: inst.dueDate,
          principalAmount: inst.principalAmount,
          interestAmount: inst.interestAmount,
          totalAmount: inst.totalAmount,
          status: 'PENDING',
        })),
      },
    },
    include: {
      client: true,
      route: true,
      installments: { orderBy: { number: 'asc' } },
    },
  });

  // Si el usuario tiene una caja abierta hoy y se solicita descontar desembolso
  if (params.deductFromCashRegister !== false) {
    const today = getTodayISO();
    const openBox = await prisma.cashRegister.findFirst({
      where: {
        collectorId: params.createdById,
        date: today,
        status: 'OPEN',
      },
    });
    if (openBox) {
      const newDisbursed = roundMoney(openBox.totalDisbursed + simulation.principal);
      const newExpected = roundMoney(
        openBox.openingBalance + openBox.totalCollected - newDisbursed - openBox.totalExpenses
      );
      await prisma.cashRegister.update({
        where: { id: openBox.id },
        data: {
          totalDisbursed: newDisbursed,
          expectedBalance: newExpected,
          movements: {
            create: {
              type: 'DISBURSEMENT',
              amount: simulation.principal,
              description: `Desembolso préstamo ${loan.code} - ${client.fullName}`,
              referenceId: loan.id,
            },
          },
        },
      });
    }
  }

  return loan;
}

export interface RegisterPaymentParams {
  loanId: string;
  installmentId?: string;
  collectorId: string;
  amount: number;
  paymentMethod?: 'CASH' | 'TRANSFER' | 'OTHER';
  notes?: string;
}

export async function registerPayment(params: RegisterPaymentParams) {
  if (params.amount <= 0) {
    throw new Error('El monto del pago debe ser mayor a 0');
  }

  await syncOverdueAndLateFees();

  const loan = await prisma.loan.findUnique({
    where: { id: params.loanId },
    include: {
      client: true,
      installments: { orderBy: { number: 'asc' } },
    },
  });

  if (!loan) {
    throw new Error('Préstamo no encontrado');
  }
  if (loan.status === 'PAID' || loan.status === 'CANCELLED') {
    throw new Error('Este préstamo ya se encuentra liquidado o cancelado');
  }

  let remainingToApply = roundMoney(params.amount);
  let totalAppliedLateFee = 0;
  let totalAppliedInterest = 0;
  let totalAppliedPrincipal = 0;
  let primaryInstallmentId: string | undefined = params.installmentId;

  // Ordenar cuotas: si viene installmentId primero esa, luego el resto en orden numérico
  const pendingInstallments = loan.installments.filter((i) => i.status !== 'PAID');
  if (params.installmentId) {
    pendingInstallments.sort((a, b) => {
      if (a.id === params.installmentId) return -1;
      if (b.id === params.installmentId) return 1;
      return a.number - b.number;
    });
  }

  if (pendingInstallments.length === 0) {
    throw new Error('No hay cuotas pendientes en este préstamo');
  }

  const today = getTodayISO();

  for (const inst of pendingInstallments) {
    if (remainingToApply <= 0.009) break;
    if (!primaryInstallmentId) primaryInstallmentId = inst.id;

    // 1. Primero se cubre la mora pendiente de la cuota
    const pendingLateFee = roundMoney(Math.max(0, inst.lateFeeAmount - inst.lateFeePaid));
    let payLateFee = 0;
    if (pendingLateFee > 0 && remainingToApply > 0) {
      payLateFee = roundMoney(Math.min(remainingToApply, pendingLateFee));
      remainingToApply = roundMoney(remainingToApply - payLateFee);
      totalAppliedLateFee = roundMoney(totalAppliedLateFee + payLateFee);
    }

    // 2. Luego se cubre el saldo de la cuota (interés proporcional + capital)
    const pendingQuota = roundMoney(Math.max(0, inst.totalAmount - inst.paidAmount));
    let payQuota = 0;
    if (pendingQuota > 0 && remainingToApply > 0) {
      payQuota = roundMoney(Math.min(remainingToApply, pendingQuota));
      remainingToApply = roundMoney(remainingToApply - payQuota);

      // Distribución interés primero dentro de la cuota
      const interestAlreadyPaid = Math.min(inst.paidAmount, inst.interestAmount);
      const pendingInterest = roundMoney(Math.max(0, inst.interestAmount - interestAlreadyPaid));
      const payInterest = roundMoney(Math.min(payQuota, pendingInterest));
      const payPrincipal = roundMoney(Math.max(0, payQuota - payInterest));

      totalAppliedInterest = roundMoney(totalAppliedInterest + payInterest);
      totalAppliedPrincipal = roundMoney(totalAppliedPrincipal + payPrincipal);
    }

    const newPaidAmount = roundMoney(inst.paidAmount + payQuota);
    const newLateFeePaid = roundMoney(inst.lateFeePaid + payLateFee);
    const isFullyPaid =
      newPaidAmount >= inst.totalAmount - 0.009 &&
      newLateFeePaid >= inst.lateFeeAmount - 0.009;

    const newStatus = isFullyPaid
      ? 'PAID'
      : inst.dueDate < today
      ? 'OVERDUE'
      : newPaidAmount > 0
      ? 'PARTIAL'
      : 'PENDING';

    await prisma.installment.update({
      where: { id: inst.id },
      data: {
        paidAmount: newPaidAmount,
        lateFeePaid: newLateFeePaid,
        status: newStatus,
        paidAt: isFullyPaid ? new Date() : inst.paidAt,
      },
    });
  }

  // Verificar caja abierta del cobrador
  const openBox = await prisma.cashRegister.findFirst({
    where: {
      collectorId: params.collectorId,
      date: today,
      status: 'OPEN',
    },
  });

  const receiptCount = await prisma.payment.count();
  const compactDate = today.replace(/-/g, '');
  const receiptNumber = `REC-${compactDate}-${String(receiptCount + 1).padStart(4, '0')}`;

  const payment = await prisma.payment.create({
    data: {
      receiptNumber,
      loanId: loan.id,
      installmentId: primaryInstallmentId,
      clientId: loan.clientId,
      collectorId: params.collectorId,
      cashRegisterId: openBox?.id,
      amount: roundMoney(params.amount),
      appliedToLateFee: totalAppliedLateFee,
      appliedToInterest: totalAppliedInterest,
      appliedToPrincipal: totalAppliedPrincipal,
      paymentMethod: params.paymentMethod ?? 'CASH',
      notes: params.notes,
    },
    include: {
      client: true,
      loan: true,
      collector: { select: { id: true, name: true, email: true } },
    },
  });

  // Recalcular totales del préstamo
  const updatedInstallments = await prisma.installment.findMany({
    where: { loanId: loan.id },
  });
  const totalBasePaid = roundMoney(updatedInstallments.reduce((acc, i) => acc + i.paidAmount, 0));
  const remainingAmount = roundMoney(Math.max(0, loan.totalAmount - totalBasePaid));
  const allPaid = updatedInstallments.every((i) => i.status === 'PAID');
  const anyOverdue = updatedInstallments.some((i) => i.status === 'OVERDUE');

  await prisma.loan.update({
    where: { id: loan.id },
    data: {
      paidAmount: totalBasePaid,
      remainingAmount,
      status: allPaid ? 'PAID' : anyOverdue ? 'OVERDUE' : 'ACTIVE',
    },
  });

  // Si es pago en efectivo y hay caja abierta, actualizar cuadre de caja
  if (openBox && (params.paymentMethod ?? 'CASH') === 'CASH') {
    const newCollected = roundMoney(openBox.totalCollected + params.amount);
    const newExpected = roundMoney(
      openBox.openingBalance + newCollected - openBox.totalDisbursed - openBox.totalExpenses
    );
    await prisma.cashRegister.update({
      where: { id: openBox.id },
      data: {
        totalCollected: newCollected,
        expectedBalance: newExpected,
        movements: {
          create: {
            type: 'COLLECTION',
            amount: roundMoney(params.amount),
            description: `Cobro ${receiptNumber} - ${loan.client.fullName} (${loan.code})`,
            referenceId: payment.id,
          },
        },
      },
    });
  }

  return {
    ...payment,
    loan: {
      ...payment.loan,
      paidAmount: totalBasePaid,
      remainingAmount,
      status: allPaid ? 'PAID' : anyOverdue ? 'OVERDUE' : 'ACTIVE',
    },
  };
}
