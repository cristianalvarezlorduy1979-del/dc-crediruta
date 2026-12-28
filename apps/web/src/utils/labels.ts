export function installmentStatusLabel(status: string): string {
  const map: Record<string, string> = {
    PAID: 'PAGADA',
    PENDING: 'PENDIENTE',
    PARTIAL: 'PARCIAL',
    OVERDUE: 'VENCIDA',
  };
  return map[status] || status;
}

export function loanStatusLabel(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: 'ACTIVO',
    OVERDUE: 'EN MORA',
    PAID: 'PAGADO',
    DEFAULTED: 'INCUMPLIDO',
    CANCELLED: 'CANCELADO',
  };
  return map[status] || status;
}

export function paymentMethodLabel(method: string): string {
  const map: Record<string, string> = {
    CASH: 'Efectivo',
    TRANSFER: 'Transferencia',
    OTHER: 'Otro',
  };
  return map[method] || method;
}

export function cashBoxStatusLabel(status: string): string {
  const map: Record<string, string> = {
    OPEN: 'ABIERTA',
    CLOSED: 'CERRADA',
    APPROVED: 'APROBADA',
  };
  return map[status] || status;
}

export function cashMovementTypeLabel(type: string): string {
  const map: Record<string, string> = {
    COLLECTION: 'COBRO',
    DISBURSEMENT: 'DESEMBOLSO',
    EXPENSE: 'GASTO',
    DEPOSIT: 'BASE / INGRESO',
    ADJUSTMENT: 'AJUSTE',
  };
  return map[type] || type;
}

export function interestTypeLabel(type: string): string {
  const map: Record<string, string> = {
    SIMPLE: 'Simple',
    FRANCES: 'Francés',
  };
  return map[type] || type;
}

export function frequencyLabel(freq: string): string {
  const map: Record<string, string> = {
    DAILY: 'Diario',
    WEEKLY: 'Semanal',
    BIWEEKLY: 'Quincenal',
    MONTHLY: 'Mensual',
  };
  return map[freq] || freq;
}
