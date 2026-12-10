export const ADVANCE_PERCENT_OPTIONS = [20, 50, 100] as const;
export type AdvancePercentOption = (typeof ADVANCE_PERCENT_OPTIONS)[number];

export interface AdvanceBreakdown {
  monthlyRent: number;
  securityDeposit: number;
  moveInTotal: number;
  advancePercent: AdvancePercentOption;
  advanceAmount: number;
  remainingDueAtMoveIn: number;
}

export interface CancellationRefundPreview {
  daysBeforeMoveIn: number;
  refundPercent: number;
  retainedPercent: number;
  refundAmount: number;
  retainedAmount: number;
  tierLabel: string;
}

export function calculateAdvanceBreakdown(params: {
  monthlyRent: number;
  securityDeposit: number;
  advancePercent: AdvancePercentOption;
}): AdvanceBreakdown {
  const moveInTotal = Math.max(0, params.monthlyRent + params.securityDeposit);
  const advanceAmount = Math.round((moveInTotal * params.advancePercent) / 100);
  const remainingDueAtMoveIn = Math.max(0, moveInTotal - advanceAmount);

  return {
    monthlyRent: params.monthlyRent,
    securityDeposit: params.securityDeposit,
    moveInTotal,
    advancePercent: params.advancePercent,
    advanceAmount,
    remainingDueAtMoveIn,
  };
}

/**
 * Computes pre-check-in cancellation refund % based on days remaining before moveInDate:
 * - 7+ days before move-in: 100% return
 * - 3 to 6 days before move-in: 75% return (25% bed-hold fee)
 * - 0 to 2 days before move-in (or after): 50% return (50% bed-hold fee)
 */
export function calculateCancellationRefund(params: {
  advanceAmount: number;
  moveInDate: Date;
  cancelDate?: Date;
}): CancellationRefundPreview {
  const now = params.cancelDate ?? new Date();
  const msPerDay = 86_400_000;
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfMoveIn = new Date(
    Date.UTC(
      params.moveInDate.getUTCFullYear(),
      params.moveInDate.getUTCMonth(),
      params.moveInDate.getUTCDate()
    )
  );
  const daysBeforeMoveIn = Math.floor((startOfMoveIn.getTime() - startOfToday.getTime()) / msPerDay);

  let refundPercent = 50;
  let tierLabel = 'Under 3 days / Last-minute cancellation (50% return)';

  if (daysBeforeMoveIn >= 7) {
    refundPercent = 100;
    tierLabel = '7+ days before move-in (100% full return)';
  } else if (daysBeforeMoveIn >= 3) {
    refundPercent = 75;
    tierLabel = '3–6 days before move-in (75% return)';
  }

  const refundAmount = Math.round((params.advanceAmount * refundPercent) / 100);
  const retainedAmount = Math.max(0, params.advanceAmount - refundAmount);

  return {
    daysBeforeMoveIn,
    refundPercent,
    retainedPercent: 100 - refundPercent,
    refundAmount,
    retainedAmount,
    tierLabel,
  };
}

export const ADVANCE_POLICY_SUMMARY = {
  adjustmentRule:
    '100% of your advance payment is adjusted directly into your Move-In Total (1st Month Rent + Refundable Security Deposit) with zero brokerage.',
  preMoveInRefundTiers: [
    { window: '7+ days before move-in', returnPercent: 100, note: 'Full advance refunded' },
    {
      window: '3 to 6 days before move-in',
      returnPercent: 75,
      note: '25% retained for bed hold; 75% returned',
    },
    {
      window: '0 to 2 days before move-in / No-show',
      returnPercent: 50,
      note: '50% retained for bed hold; 50% returned',
    },
  ],
  postCheckInDepositReturn:
    'After check-in, your security deposit earns 100% return upon completing the room lock-in period with 30-day notice (50% return on early lock-in exit), refunded within 7 working days.',
};
