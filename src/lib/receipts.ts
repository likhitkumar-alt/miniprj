import { formatINR, formatShortDate } from './utils.ts';
import type { RoomReservationData } from '../types/pg.ts';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadAdvanceReceipt(booking: RoomReservationData) {
  const propObj =
    typeof booking.propertyId === 'object' && booking.propertyId !== null
      ? booking.propertyId
      : null;
  const roomObj =
    typeof booking.roomId === 'object' && booking.roomId !== null ? booking.roomId : null;
  const bedObj =
    typeof booking.bedId === 'object' && booking.bedId !== null ? booking.bedId : null;

  const propName = propObj?.name ?? 'Sai Teja Gents PG';
  const addr = propObj?.address
    ? `${propObj.address.line1}, ${propObj.address.area}, ${propObj.address.city} - ${propObj.address.pincode}`
    : '4th Cross Road, AECS Layout A Block, Brookefield / Kundalahalli, Bengaluru - 560037';

  const moveInTotal = booking.moveInTotal ?? booking.monthlyRent + booking.securityDeposit;
  const advanceAmount = booking.advanceAmount ?? 0;
  const remainingDue = booking.remainingDueAtMoveIn ?? Math.max(0, moveInTotal - advanceAmount);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Advance Booking Receipt - ${escapeHtml(booking.receiptNumber ?? booking._id)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; max-width: 680px; margin: 40px auto; padding: 24px; border: 1px solid #cbd5e1; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #0f766e; }
  p { margin: 4px 0; font-size: 13px; color: #475569; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  th { color: #475569; font-weight: 600; }
  .num { text-align: right; font-family: monospace; }
  .total td { font-weight: 700; border-top: 2px solid #0f172a; }
  .policy { margin-top: 20px; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 12px; color: #334155; }
</style>
</head>
<body>
  <h1>${escapeHtml(propName)} — Advance Booking Receipt</h1>
  <p>${escapeHtml(addr)}</p>
  <p>Receipt No: <strong>${escapeHtml(booking.receiptNumber ?? 'PENDING')}</strong> | Status: <strong>${escapeHtml(booking.status.toUpperCase())}</strong></p>
  <p>Resident / Guest: <strong>${escapeHtml(booking.leadName ?? 'Guest')}</strong> (${escapeHtml(booking.leadEmail ?? '—')} · ${escapeHtml(booking.leadPhone ?? '—')})</p>
  <p>Room & Bed: <strong>Room ${escapeHtml(roomObj?.roomNumber ?? '—')} · Bed ${escapeHtml(bedObj?.bedCode ?? '—')}</strong> | Move-In Date: <strong>${escapeHtml(formatShortDate(booking.moveInDate))}</strong></p>
  <table>
    <thead><tr><th>Description</th><th class="num">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>1st Month Accommodation Rent</td><td class="num">${formatINR(booking.monthlyRent)}</td></tr>
      <tr><td>Refundable Security Deposit</td><td class="num">${formatINR(booking.securityDeposit)}</td></tr>
      <tr><td>Total Move-In Package</td><td class="num">${formatINR(moveInTotal)}</td></tr>
      <tr class="total"><td>Advance Paid (${booking.advancePercent ?? 0}% via ${escapeHtml(booking.paymentGateway ?? 'Online')})</td><td class="num">${formatINR(advanceAmount)}</td></tr>
      <tr><td>Remaining Balance Due at Check-In</td><td class="num">${formatINR(remainingDue)}</td></tr>
    </tbody>
  </table>
  <div class="policy">
    <strong>Advance Adjustment & Return % Policy:</strong><br/>
    • 100% of advance paid is credited toward your Move-In Total.<br/>
    • Pre-move-in cancellation return: 100% if cancelled 7+ days before move-in; 75% if cancelled 3–6 days prior; 50% if cancelled within 0–2 days.<br/>
    • Post-check-in deposit return: 100% after lock-in + 30-day notice (50% on early lock-in exit), refunded within 7 working days.
  </div>
  <p style="margin-top:16px;">Transaction Reference: ${escapeHtml(booking.transactionId ?? '—')} | Paid On: ${escapeHtml(formatShortDate(booking.paidAt))}</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SaiTejaGentsPG_Advance_Receipt_${booking.receiptNumber ?? booking._id}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
