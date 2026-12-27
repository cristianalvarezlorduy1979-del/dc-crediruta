export type UserRole = 'ADMIN' | 'COBRADOR';

export type InterestType = 'SIMPLE' | 'FRANCES';

export type PaymentFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export type LateFeeType = 'PERCENT_DAILY' | 'PERCENT_INSTALLMENT' | 'FIXED_DAILY' | 'FIXED_INSTALLMENT';

export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'PAID' | 'DEFAULTED' | 'CANCELLED';

export type InstallmentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'OTHER';

export type CashRegisterStatus = 'OPEN' | 'CLOSED' | 'APPROVED';

export type CashMovementType = 'COLLECTION' | 'DISBURSEMENT' | 'EXPENSE' | 'DEPOSIT' | 'ADJUSTMENT';

export interface LoanSimulationInput {
  principal: number;
  interestRate: number; // Porcentaje (ej. 20 = 20%)
  interestType: InterestType;
  frequency: PaymentFrequency;
  termCount: number; // Número de cuotas
  startDate: string; // ISO date YYYY-MM-DD
  skipSundays?: boolean; // Muy usado en cobro diario
}

export interface GeneratedInstallment {
  number: number;
  dueDate: string; // YYYY-MM-DD
  principalAmount: number;
  interestAmount: number;
  totalAmount: number;
  remainingBalance: number;
}

export interface LoanSimulationResult {
  principal: number;
  totalInterest: number;
  totalAmount: number;
  installmentAmount: number;
  installments: GeneratedInstallment[];
}

export interface LateFeeCalculationInput {
  dueDate: string;
  referenceDate: string;
  pendingAmount: number;
  lateFeeType: LateFeeType;
  lateFeeValue: number;
  graceDays?: number;
}

export interface LateFeeCalculationResult {
  daysLate: number;
  effectiveDaysLate: number;
  lateFee: number;
}
