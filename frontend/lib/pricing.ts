export const FCFA_PER_USD = 500;

export function fcfaToUsd(amountFcfa: number): number {
  if (!Number.isFinite(amountFcfa) || amountFcfa <= 0) return 0;
  return Math.round((amountFcfa / FCFA_PER_USD) * 100) / 100;
}

export function formatUsd(amountFcfa: number): string {
  const usd = fcfaToUsd(amountFcfa);
  const formatted = Number.isInteger(usd)
    ? usd.toLocaleString("fr-FR")
    : usd.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${formatted} $`;
}
