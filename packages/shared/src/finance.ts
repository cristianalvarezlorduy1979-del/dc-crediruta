import {
  GeneratedInstallment,
  LateFeeCalculationInput,
  LateFeeCalculationResult,
  LoanSimulationInput,
  LoanSimulationResult,
  PaymentFrequency,
} from './types';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatDateISO(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateISO(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addPeriod(
  baseDate: Date,
  frequency: PaymentFrequency,
  stepIndex: number,
  skipSundays: boolean
): Date {
  const next = new Date(baseDate.getTime());

  if (frequency === 'DAILY') {
    let added = 0;
    while (added < stepIndex) {
      next.setUTCDate(next.getUTCDate() + 1);
      if (skipSundays && next.getUTCDay() === 0) {
        continue;
      }
      added++;
    }
    return next;
  }

  if (frequency === 'WEEKLY') {
    next.setUTCDate(next.getUTCDate() + 7 * stepIndex);
  } else if (frequency === 'BIWEEKLY') {
    next.setUTCDate(next.getUTCDate() + 15 * stepIndex);
  } else {
    next.setUTCMonth(next.getUTCMonth() + stepIndex);
  }

  if (skipSundays && next.getUTCDay() === 0) {
    next.setUTCDate(next.getUTCDate() + 1);
  }

  return next;
}

/**
 * Calcula tabla de amortización y totales de un préstamo.
 * - SIMPLE: interés fijo sobre capital (principal * rate / 100), repartido en cuotas iguales.
 * - FRANCES: interés compuesto sobre saldo insoluto con cuota periódica constante.
 *   La tasa ingresada se interpreta como tasa periódica por cuota si es DAILY/WEEKLY/BIWEEKLY/MONTHLY
 *   o mensual ajustada proporcionalmente al período para máxima claridad en microcrédito:
 *   Aquí usamos tasa mensual equivalente al período (mensual = r, quincenal = r/2, semanal = r/4, diaria = r/30).
 */
export function simulateLoan(input: LoanSimulationInput): LoanSimulationResult {
  const {
    principal,
    interestRate,
    interestType,
    frequency,
    termCount,
    startDate,
    skipSundays = true,
  } = input;

  if (principal <= 0) throw new Error('El capital debe ser mayor a 0');
  if (interestRate < 0) throw new Error('La tasa de interés no puede ser negativa');
  if (termCount <= 0 || !Number.isInteger(termCount)) {
    throw new Error('El número de cuotas debe ser un entero positivo');
  }

  const baseDate = parseDateISO(startDate);
  const installments: GeneratedInstallment[] = [];

  if (interestType === 'SIMPLE') {
    const totalInterest = roundMoney(principal * (interestRate / 100));
    const totalAmount = roundMoney(principal + totalInterest);
    const basePrincipalPerInstallment = roundMoney(principal / termCount);
    const baseInterestPerInstallment = roundMoney(totalInterest / termCount);

    let remainingPrincipal = principal;
    let remainingInterest = totalInterest;

    for (let i = 1; i <= termCount; i++) {
      const isLast = i === termCount;
      const pAmt = isLast ? roundMoney(remainingPrincipal) : basePrincipalPerInstallment;
      const iAmt = isLast ? roundMoney(remainingInterest) : baseInterestPerInstallment;
      const total = roundMoney(pAmt + iAmt);

      remainingPrincipal = roundMoney(Math.max(0, remainingPrincipal - pAmt));
      remainingInterest = roundMoney(Math.max(0, remainingInterest - iAmt));

      const dueDate = addPeriod(baseDate, frequency, i, skipSundays);
      installments.push({
        number: i,
        dueDate: formatDateISO(dueDate),
        principalAmount: pAmt,
        interestAmount: iAmt,
        totalAmount: total,
        remainingBalance: roundMoney(remainingPrincipal + remainingInterest),
      });
    }

    return {
      principal: roundMoney(principal),
      totalInterest,
      totalAmount,
      installmentAmount: installments[0]?.totalAmount ?? 0,
      installments,
    };
  }

  // Sistema FRANCÉS (cuota fija sobre saldo insoluto)
  const monthlyRate = interestRate / 100;
  const periodDivisor: Record<PaymentFrequency, number> = {
    MONTHLY: 1,
    BIWEEKLY: 2,
    WEEKLY: 4,
    DAILY: 30,
  };
  const periodRate = monthlyRate / periodDivisor[frequency];

  let fixedInstallment: number;
  if (periodRate === 0) {
    fixedInstallment = roundMoney(principal / termCount);
  } else {
    const factor = Math.pow(1 + periodRate, termCount);
    fixedInstallment = roundMoney((principal * (periodRate * factor)) / (factor - 1));
  }

  let balance = principal;
  let totalInterestAcc = 0;

  for (let i = 1; i <= termCount; i++) {
    const isLast = i === termCount;
    const iAmt = roundMoney(balance * periodRate);
    let pAmt = isLast ? roundMoney(balance) : roundMoney(fixedInstallment - iAmt);
    if (pAmt < 0) pAmt = 0;
    const total = roundMoney(pAmt + iAmt);

    balance = roundMoney(Math.max(0, balance - pAmt));
    totalInterestAcc = roundMoney(totalInterestAcc + iAmt);

    const dueDate = addPeriod(baseDate, frequency, i, skipSundays);
    installments.push({
      number: i,
      dueDate: formatDateISO(dueDate),
      principalAmount: pAmt,
      interestAmount: iAmt,
      totalAmount: total,
      remainingBalance: balance,
    });
  }

  return {
    principal: roundMoney(principal),
    totalInterest: totalInterestAcc,
    totalAmount: roundMoney(principal + totalInterestAcc),
    installmentAmount: fixedInstallment,
    installments,
  };
}

/**
 * Calcula los días de retraso y el monto de mora acumulada para una cuota vencida.
 */
export function calculateLateFee(input: LateFeeCalculationInput): LateFeeCalculationResult {
  const { dueDate, referenceDate, pendingAmount, lateFeeType, lateFeeValue, graceDays = 0 } = input;

  if (pendingAmount <= 0 || lateFeeValue <= 0) {
    return { daysLate: 0, effectiveDaysLate: 0, lateFee: 0 };
  }

  const due = parseDateISO(dueDate);
  const ref = parseDateISO(referenceDate);
  const diffMs = ref.getTime() - due.getTime();
  const daysLate = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const effectiveDaysLate = Math.max(0, daysLate - graceDays);

  if (effectiveDaysLate <= 0) {
    return { daysLate, effectiveDaysLate: 0, lateFee: 0 };
  }

  let lateFee = 0;
  switch (lateFeeType) {
    case 'PERCENT_DAILY':
      lateFee = pendingAmount * (lateFeeValue / 100) * effectiveDaysLate;
      break;
    case 'PERCENT_INSTALLMENT':
      lateFee = pendingAmount * (lateFeeValue / 100);
      break;
    case 'FIXED_DAILY':
      lateFee = lateFeeValue * effectiveDaysLate;
      break;
    case 'FIXED_INSTALLMENT':
      lateFee = lateFeeValue;
      break;
  }

  return {
    daysLate,
    effectiveDaysLate,
    lateFee: roundMoney(lateFee),
  };
}
