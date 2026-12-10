import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  LogOut,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { Button, Card, Input, Select, Textarea } from '../components/ui/primitives.tsx';
import { api } from '../lib/api.ts';
import { downloadAdvanceReceipt } from '../lib/receipts.ts';
import { formatINR, formatShortDate } from '../lib/utils.ts';
import type {
  InvoiceData,
  MealSlot,
  RoomReservationData,
  TicketData,
} from '../types/pg.ts';

function previewCancellationReturnPercent(moveInDateIso: string): number {
  const now = new Date();
  const moveIn = new Date(moveInDateIso);
  if (Number.isNaN(moveIn.getTime())) return 50;
  const startToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startMove = Date.UTC(moveIn.getUTCFullYear(), moveIn.getUTCMonth(), moveIn.getUTCDate());
  const daysLeft = Math.floor((startMove - startToday) / 86_400_000);
  if (daysLeft >= 7) return 100;
  if (daysLeft >= 3) return 75;
  return 50;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadHraReceipt(invoice: InvoiceData, residentName: string) {
  const propName = invoice.propertyId?.name ?? 'Sai Teja Gents PG';
  const addr = invoice.propertyId?.address
    ? `${invoice.propertyId.address.line1}, ${invoice.propertyId.address.area}, ${invoice.propertyId.address.city} - ${invoice.propertyId.address.pincode}`
    : '4th Cross Road, AECS Layout A Block, Brookefield / Kundalahalli, Bengaluru - 560037';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>HRA Rent Receipt - ${escapeHtml(invoice.receiptNumber ?? invoice._id)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; max-width: 680px; margin: 40px auto; padding: 24px; border: 1px solid #cbd5e1; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #0f766e; }
  p { margin: 4px 0; font-size: 13px; color: #475569; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  th { color: #475569; font-weight: 600; }
  .num { text-align: right; font-family: monospace; }
  .total td { font-weight: 700; border-top: 2px solid #0f172a; }
</style>
</head>
<body>
  <h1>${escapeHtml(propName)} — Official HRA / Rent Receipt</h1>
  <p>${escapeHtml(addr)}</p>
  <p>Receipt No: <strong>${escapeHtml(invoice.receiptNumber ?? 'PENDING')}</strong> | Billing Month: <strong>${escapeHtml(invoice.billingMonth)}</strong></p>
  <p>Received From: <strong>${escapeHtml(residentName)}</strong> (Room ${escapeHtml(invoice.roomId?.roomNumber ?? '—')}, Bed ${escapeHtml(invoice.bedId?.bedCode ?? '—')})</p>
  <table>
    <thead><tr><th>Description</th><th class="num">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Monthly Accommodation Rent</td><td class="num">${formatINR(invoice.baseRent)}</td></tr>
      ${
        (invoice.securityDepositCharge ?? 0) > 0
          ? `<tr><td>Refundable Security Deposit</td><td class="num">${formatINR(invoice.securityDepositCharge ?? 0)}</td></tr>`
          : ''
      }
      <tr><td>Electricity Sub-Meter (${invoice.electricityUnits} units)</td><td class="num">${formatINR(invoice.electricityCharge)}</td></tr>
      <tr><td>Meal Opt-Out Credit</td><td class="num">-${formatINR(invoice.mealDeduction)}</td></tr>
      <tr><td>GST (Residential Exemption)</td><td class="num">${formatINR(invoice.gstAmount)}</td></tr>
      <tr class="total"><td>Total Paid (${escapeHtml(invoice.paymentGateway ?? 'Online')})</td><td class="num">${formatINR(invoice.totalAmount)}</td></tr>
    </tbody>
  </table>
  <p style="margin-top:24px;">Transaction Reference: ${escapeHtml(invoice.transactionId ?? '—')} | Paid On: ${escapeHtml(formatShortDate(invoice.paidAt))}</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SaiTejaGentsPG_HRA_Receipt_${invoice.billingMonth}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ResidentPortalPage() {
  const { user, isLoading, refetchUser } = useAuth();
  const queryClient = useQueryClient();

  const [gatewayByInvoice, setGatewayByInvoice] = useState<
    Record<string, 'razorpay_mock' | 'stripe_mock' | 'upi'>
  >({});
  const [ticketCategory, setTicketCategory] = useState<TicketData['category']>('Wi-Fi');
  const [ticketPriority, setTicketPriority] = useState<TicketData['priority']>('medium');
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [mealDate, setMealDate] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().split('T')[0]
  );
  const [reservationNotice, setReservationNotice] = useState<string | null>(null);
  const [latePassDate, setLatePassDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [lateReturnTime, setLateReturnTime] = useState('12:30 AM');
  const [latePassReason, setLatePassReason] = useState('');
  const [noticeDate, setNoticeDate] = useState(() =>
    new Date(Date.now() + 30 * 86_400_000).toISOString().split('T')[0]
  );
  const [portalNotice, setPortalNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<'invoices' | 'meals_pass' | 'support_notice' | 'bookings'>(
    'invoices'
  );

  const isResidentOrAdmin = Boolean(
    user && (user.role === 'resident' || user.role === 'admin')
  );

  const myBookingsQuery = useQuery({
    queryKey: ['my', 'bookings'],
    queryFn: async () => (await api.listMyBookings()).bookings ?? [],
    enabled: Boolean(user),
  });

  const invoicesQuery = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => (await api.listInvoices()).invoices ?? [],
    enabled: isResidentOrAdmin,
  });

  const ticketsQuery = useQuery({
    queryKey: ['tickets'],
    queryFn: async () => (await api.listTickets()).tickets ?? [],
    enabled: isResidentOrAdmin,
  });

  const cancelReservationMutation = useMutation({
    mutationFn: (id: string) => api.cancelReservation(id, 'Cancelled by user in portal'),
    onSuccess: (res) => {
      setReservationNotice(res.message);
      queryClient.invalidateQueries({ queryKey: ['my', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reservations'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'beds'] });
    },
  });

  const payMutation = useMutation({
    mutationFn: ({
      id,
      gateway,
    }: {
      id: string;
      gateway: 'razorpay_mock' | 'stripe_mock' | 'upi';
    }) => api.payInvoice(id, gateway),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  const createTicketMutation = useMutation({
    mutationFn: api.createTicket,
    onSuccess: () => {
      setTicketTitle('');
      setTicketDesc('');
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  const mealOptOutMutation = useMutation({
    mutationFn: api.toggleMealOptOut,
    onSuccess: async () => {
      await refetchUser();
    },
  });

  const latePassMutation = useMutation({
    mutationFn: api.requestLatePass,
    onSuccess: async (res) => {
      setLatePassReason('');
      setPortalNotice({ type: 'ok', text: res.message });
      await refetchUser();
    },
    onError: (err) => {
      setPortalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to issue late-entry pass.',
      });
    },
  });

  const submitNoticeMutation = useMutation({
    mutationFn: api.submitMoveOutNotice,
    onSuccess: async (res) => {
      setPortalNotice({ type: 'ok', text: res.message });
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: ['admin', 'beds'] });
    },
    onError: (err) => {
      setPortalNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit move-out notice.',
      });
    },
  });

  const withdrawNoticeMutation = useMutation({
    mutationFn: api.withdrawMoveOutNotice,
    onSuccess: async (res) => {
      setPortalNotice({ type: 'ok', text: res.message });
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: ['admin', 'beds'] });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-500">Loading resident portal...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            My Bookings &amp; Resident Portal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in to view your PG room advance bookings, download receipts, or manage your
            resident invoices, maintenance tickets, and meal opt-outs.
          </p>
          <Link to="/auth" className="mt-5 inline-block">
            <Button>Go to Sign In</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const reservations = (myBookingsQuery.data ?? []).filter(
    (b): b is RoomReservationData => 'bookingType' in b && b.bookingType === 'reservation'
  );

  const assignedRoom =
    typeof user.assignedRoomId === 'object' && user.assignedRoomId !== null
      ? user.assignedRoomId
      : null;
  const assignedBed =
    typeof user.assignedBedId === 'object' && user.assignedBedId !== null
      ? user.assignedBedId
      : null;

  const currentOptOutForDate =
    user.mealOptOuts?.find((entry) => entry.date === mealDate)?.meals ?? [];

  const handleToggleMeal = (slot: MealSlot) => {
    const nextMeals = currentOptOutForDate.includes(slot)
      ? currentOptOutForDate.filter((m) => m !== slot)
      : [...currentOptOutForDate, slot];
    mealOptOutMutation.mutate({ date: mealDate, meals: nextMeals });
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketTitle.trim() || !ticketDesc.trim()) return;
    createTicketMutation.mutate({
      category: ticketCategory,
      priority: ticketPriority,
      title: ticketTitle,
      description: ticketDesc,
    });
  };

  const resolvedTab = isResidentOrAdmin ? activeTab : 'bookings';

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Resident Header Summary & Tab Switcher */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#0f766e]">Resident Self-Service Portal</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {assignedRoom
              ? `Room ${assignedRoom.roomNumber} · Bed ${assignedBed?.bedCode ?? '—'} · Checked in ${formatShortDate(user.checkInDate)}`
              : 'Manage your room bookings, invoices, tickets, and meal schedule.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.noticeEndDate && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
              Notice active · Checkout {formatShortDate(user.noticeEndDate)}
            </div>
          )}

          {isResidentOrAdmin && (
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
              {[
                { id: 'invoices' as const, label: 'Rent & Invoices', icon: CreditCard },
                { id: 'meals_pass' as const, label: 'Meals & Gate Pass', icon: UtensilsCrossed },
                { id: 'support_notice' as const, label: 'Tickets & Notice', icon: Wrench },
                { id: 'bookings' as const, label: 'Room Bookings', icon: BedDouble },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    resolvedTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <tab.icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tab: Room Reservations & Advance Payments */}
      {resolvedTab === 'bookings' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BedDouble className="h-5 w-5 text-[#0f766e]" />
              <h2 className="font-display text-xl font-bold text-slate-900">
                Room Reservations &amp; Advance Payments
              </h2>
            </div>
            <Link to="/rooms">
              <Button variant="outline" size="sm">
                Browse &amp; Book Rooms
              </Button>
            </Link>
          </div>

          {reservationNotice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
              {reservationNotice}
            </div>
          )}

          {reservations.length === 0 ? (
            <Card className="p-6 text-center text-sm text-slate-600">
              You have no room reservations yet. Visit the{' '}
              <Link to="/rooms" className="font-semibold text-[#0f766e] underline">
                Rooms page
              </Link>{' '}
              to lock a bed directly with 20%, 50%, or 100% advance.
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {reservations.map((res) => {
                const roomObj =
                  typeof res.roomId === 'object' && res.roomId ? res.roomId : null;
                const bedObj =
                  typeof res.bedId === 'object' && res.bedId ? res.bedId : null;
                const advPaid = res.advanceAmount ?? 0;
                const returnPct = previewCancellationReturnPercent(res.moveInDate);
                const estRefund = Math.round((advPaid * returnPct) / 100);
                const canCancel = res.status === 'confirmed' || res.status === 'pending';

                return (
                  <Card key={res._id} className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-[#0f766e]">
                          {res.receiptNumber ?? 'Room Reservation'}
                        </p>
                        <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                          Room {roomObj?.roomNumber ?? '—'} · Bed {bedObj?.bedCode ?? '—'}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Move-In: {formatShortDate(res.moveInDate)} ·{' '}
                          {roomObj?.sharingType?.toUpperCase() ?? ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          res.status === 'cancelled'
                            ? 'bg-red-50 text-red-700'
                            : res.status === 'checked_in'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-teal-50 text-[#0f766e]'
                        }`}
                      >
                        {res.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-600">Advance Paid ({res.advancePercent ?? 0}%)</span>
                        <span className="font-mono-tabular font-semibold text-emerald-700">
                          {formatINR(advPaid)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Balance Due at Check-In</span>
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {formatINR(res.remainingDueAtMoveIn ?? 0)}
                        </span>
                      </div>
                      {res.status === 'cancelled' && (
                        <div className="flex justify-between border-t border-slate-200 pt-1 text-amber-800">
                          <span>Refunded ({res.refundPercent ?? 0}% Return)</span>
                          <span className="font-mono-tabular font-semibold">
                            {formatINR(res.refundAmount ?? 0)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => downloadAdvanceReceipt(res)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Advance Receipt
                      </Button>

                      {canCancel && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={cancelReservationMutation.isPending}
                          onClick={() => cancelReservationMutation.mutate(res._id)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          Cancel ({returnPct}% Return · {formatINR(estRefund)})
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {isResidentOrAdmin && resolvedTab === 'invoices' && (
        <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-[#0f766e]" />
          <h2 className="font-display text-xl font-bold text-slate-900">
            Rent & Utility Invoices
          </h2>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3 text-right">Base Rent</th>
                  <th className="px-4 py-3 text-right">Deposit</th>
                  <th className="px-4 py-3 text-right">Electricity</th>
                  <th className="px-4 py-3 text-right">Credits</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(invoicesQuery.data ?? []).map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono-tabular font-medium text-slate-900">
                      {inv.billingMonth}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-700">
                      {formatINR(inv.baseRent)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-700">
                      {(inv.securityDepositCharge ?? 0) > 0
                        ? formatINR(inv.securityDepositCharge ?? 0)
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-700">
                      {formatINR(inv.electricityCharge)} ({inv.electricityUnits}u)
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-emerald-700">
                      -{formatINR(inv.mealDeduction)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular font-semibold text-slate-900">
                      {formatINR(inv.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5">
                      {inv.paymentStatus === 'paid' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Paid
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">Unpaid</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {inv.paymentStatus === 'paid' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => downloadHraReceipt(inv, user.name)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          HRA Receipt
                        </Button>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <Select
                            className="h-9 w-36 text-xs"
                            value={gatewayByInvoice[inv._id] ?? 'razorpay_mock'}
                            onChange={(e) =>
                              setGatewayByInvoice((prev) => ({
                                ...prev,
                                [inv._id]: e.target.value as
                                  | 'razorpay_mock'
                                  | 'stripe_mock'
                                  | 'upi',
                              }))
                            }
                          >
                            <option value="razorpay_mock">Razorpay (Test)</option>
                            <option value="stripe_mock">Stripe (Test)</option>
                            <option value="upi">UPI Instant</option>
                          </Select>
                          <Button
                            size="sm"
                            disabled={payMutation.isPending}
                            onClick={() =>
                              payMutation.mutate({
                                id: inv._id,
                                gateway: gatewayByInvoice[inv._id] ?? 'razorpay_mock',
                              })
                            }
                          >
                            Pay {formatINR(inv.totalAmount)}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!invoicesQuery.isLoading && (invoicesQuery.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                      No invoices generated yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
      )}

      {/* Tab: Meals & Digital Gate Pass */}
      {isResidentOrAdmin && resolvedTab === 'meals_pass' && (
        <div className="space-y-6">
          {portalNotice && (
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
                portalNotice.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {portalNotice.text}
            </div>
          )}

          <div className="grid gap-8 lg:grid-cols-12">
            {/* Meal Opt-Out */}
            <Card className="space-y-5 p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-5 w-5 text-[#0f766e]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Daily Meal Opt-Out Toggle
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Going out for work or traveling? Opt out at least 4 hours ahead to reduce food waste
            and earn ₹45/meal sustainability credits.
          </p>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Select Date</label>
            <Input
              type="date"
              value={mealDate}
              onChange={(e) => setMealDate(e.target.value)}
            />
          </div>

          <div className="space-y-2.5">
            {(
              [
                { slot: 'breakfast' as const, label: 'Breakfast', time: '7:30 – 9:45 AM' },
                { slot: 'lunch' as const, label: 'Lunch', time: '12:30 – 2:30 PM' },
                { slot: 'dinner' as const, label: 'Dinner', time: '7:45 – 10:00 PM' },
              ] as const
            ).map(({ slot, label, time }) => {
              const isOptedOut = currentOptOutForDate.includes(slot);
              return (
                <div
                  key={slot}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{label}</p>
                    <p className="font-mono-tabular text-xs text-slate-500">{time}</p>
                  </div>
                  <button
                    type="button"
                    disabled={mealOptOutMutation.isPending}
                    onClick={() => handleToggleMeal(slot)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      isOptedOut
                        ? 'border border-amber-300 bg-amber-50 text-amber-800'
                        : 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {isOptedOut ? 'Opted Out' : 'Eating In'}
                  </button>
                </div>
              );
            })}
          </div>
        </Card>

            {/* Digital Late-Entry Pass */}
            <Card className="space-y-4 p-6 lg:col-span-7">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#0f766e]" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Digital Late-Entry Pass
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                Returning after 11:30 PM due to late IT shifts or travel? Issue an instant digital
                gate pass for the night warden.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!latePassReason.trim()) return;
                  latePassMutation.mutate({
                    date: latePassDate,
                    expectedReturnTime: lateReturnTime,
                    reason: latePassReason.trim(),
                  });
                }}
                className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Date</label>
                    <Input
                      type="date"
                      value={latePassDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setLatePassDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Expected Return Time
                    </label>
                    <Select
                      value={lateReturnTime}
                      onChange={(e) => setLateReturnTime(e.target.value)}
                    >
                      <option value="12:00 AM">12:00 AM (Midnight)</option>
                      <option value="12:30 AM">12:30 AM</option>
                      <option value="01:30 AM">01:30 AM</option>
                      <option value="02:30 AM">02:30 AM</option>
                      <option value="Early Morning">After 3:00 AM / Flight</option>
                    </Select>
                  </div>
                </div>
                <Input
                  value={latePassReason}
                  onChange={(e) => setLatePassReason(e.target.value)}
                  placeholder="Reason (e.g., Production release at ITPL, late flight)"
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={latePassMutation.isPending}>
                    {latePassMutation.isPending ? 'Issuing Pass...' : 'Generate Late Pass'}
                  </Button>
                </div>
              </form>

              {(user.latePasses ?? []).length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Active / Recent Passes</p>
                  {(user.latePasses ?? []).slice(0, 3).map((p) => (
                    <div
                      key={`${p.date}-${p.passCode}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formatShortDate(p.date)} · {p.expectedReturnTime}
                        </p>
                        <p className="text-slate-600">{p.reason}</p>
                      </div>
                      <span className="font-mono-tabular font-bold text-[#0f766e]">
                        {p.passCode}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Tab: Maintenance Tickets & 30-Day Move-Out Notice */}
      {isResidentOrAdmin && resolvedTab === 'support_notice' && (
        <div className="space-y-6">
          {portalNotice && (
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
                portalNotice.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {portalNotice.text}
            </div>
          )}

          <div className="grid gap-8 lg:grid-cols-12">
            {/* Maintenance Ticketing */}
            <Card className="space-y-5 p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-[#0f766e]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Maintenance Requests
            </h2>
          </div>

          <form
            onSubmit={handleCreateTicket}
            className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as TicketData['category'])}
              >
                <option value="Wi-Fi">Wi-Fi & Network</option>
                <option value="Plumbing">Plumbing</option>
                <option value="Housekeeping">Housekeeping</option>
                <option value="Electrical">Electrical</option>
                <option value="Other">Other</option>
              </Select>
              <Select
                value={ticketPriority}
                onChange={(e) => setTicketPriority(e.target.value as TicketData['priority'])}
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </Select>
            </div>
            <Input
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder="Short summary (e.g., Slow 5GHz Wi-Fi near desk)"
              required
            />
            <Textarea
              rows={2}
              value={ticketDesc}
              onChange={(e) => setTicketDesc(e.target.value)}
              placeholder="Describe the issue and convenient access hours..."
              required
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={createTicketMutation.isPending}>
                {createTicketMutation.isPending ? 'Submitting...' : 'Submit Ticket'}
              </Button>
            </div>
          </form>

          <div className="divide-y divide-slate-100">
            {(ticketsQuery.data ?? []).map((t) => (
              <div key={t._id} className="py-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {t.category} · {t.priority.toUpperCase()} priority ·{' '}
                      {formatShortDate(t.createdAt)}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{t.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{t.description}</p>
                    {t.resolutionNotes && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-700">
                        <FileText className="h-3.5 w-3.5" />
                        Resolution: {t.resolutionNotes}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold ${
                      t.status === 'Resolved'
                        ? 'text-emerald-700'
                        : t.status === 'In Progress'
                        ? 'text-amber-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
            {!ticketsQuery.isLoading && (ticketsQuery.data ?? []).length === 0 && (
              <p className="py-6 text-center text-sm text-slate-500">
                No maintenance tickets raised yet.
              </p>
            )}
          </div>
        </Card>

            <Card className="space-y-4 p-6 lg:col-span-5">
              <div className="flex items-center gap-2">
                <LogOut className="h-5 w-5 text-[#0f766e]" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Move-Out Notice (30-Day Policy)
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                Submit a 30-day prior notice before vacating to ensure a 100% security deposit
                refund within 7 working days of checkout inspection.
              </p>

              {user.noticeEndDate ? (
                <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                  <div>
                    <p className="font-semibold text-amber-900">Active Notice Recorded</p>
                    <p className="mt-1 text-xs text-amber-800">
                      Your scheduled checkout date is{' '}
                      <strong>{formatShortDate(user.noticeEndDate)}</strong>. Your bed status is
                      synced as Notice Period.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={withdrawNoticeMutation.isPending}
                    onClick={() => withdrawNoticeMutation.mutate()}
                  >
                    {withdrawNoticeMutation.isPending
                      ? 'Updating...'
                      : 'Withdraw Move-Out Notice'}
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitNoticeMutation.mutate(noticeDate);
                  }}
                  className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Expected Vacate Date (min 7 days ahead; 30+ days for full deposit return)
                    </label>
                    <Input
                      type="date"
                      value={noticeDate}
                      min={new Date(Date.now() + 7 * 86_400_000).toISOString().split('T')[0]}
                      onChange={(e) => setNoticeDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={submitNoticeMutation.isPending}>
                      {submitNoticeMutation.isPending ? 'Submitting...' : 'Submit Move-Out Notice'}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
