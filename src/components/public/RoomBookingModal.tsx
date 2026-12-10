import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../lib/api.ts';
import { downloadAdvanceReceipt } from '../../lib/receipts.ts';
import { formatINR, formatShortDate } from '../../lib/utils.ts';
import type { RoomReservationData } from '../../types/pg.ts';
import { Button, Input, Select, Textarea } from '../ui/primitives.tsx';

const ADVANCE_TIERS = [
  {
    percent: 20 as const,
    label: '20% Token Lock',
    hint: 'Reserve bed now, pay 80% at check-in',
  },
  {
    percent: 50 as const,
    label: '50% Advance',
    hint: 'Half upfront, 50% due at check-in',
  },
  {
    percent: 100 as const,
    label: '100% Move-In',
    hint: 'Rent + deposit paid, ₹0 due at check-in',
  },
];

export function RoomBookingModal() {
  const { user, bookingModalOpen, bookingRoom, closeBookingModal } = useAuth();
  const queryClient = useQueryClient();

  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().split('T')[0];

  const [selectedBedId, setSelectedBedId] = useState('');
  const [moveInDate, setMoveInDate] = useState(tomorrow);
  const [advancePercent, setAdvancePercent] = useState<20 | 50 | 100>(20);
  const [paymentGateway, setPaymentGateway] = useState<'upi' | 'razorpay_mock' | 'stripe_mock'>(
    'upi'
  );
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [showPolicyDetails, setShowPolicyDetails] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<RoomReservationData | null>(null);

  const roomDetailsQuery = useQuery({
    queryKey: ['room', 'details', bookingRoom?._id],
    queryFn: async () => api.getRoomById(bookingRoom!._id),
    enabled: Boolean(bookingModalOpen && bookingRoom?._id),
  });

  const availableBeds = (roomDetailsQuery.data?.beds ?? []).filter(
    (b) => b.status === 'available'
  );

  useEffect(() => {
    if (!bookingModalOpen) return;
    setConfirmedBooking(null);
    setErrorMsg(null);
    setAdvancePercent(20);
    setPaymentGateway('upi');
    setMoveInDate(tomorrow);
    setNotes('');
    if (user) {
      setLeadName(user.name);
      setLeadEmail(user.email);
      setLeadPhone(user.phone);
    } else {
      setLeadName('');
      setLeadEmail('');
      setLeadPhone('');
    }
  }, [bookingModalOpen, bookingRoom?._id, user, tomorrow]);

  useEffect(() => {
    if (availableBeds.length > 0) {
      setSelectedBedId((prev) =>
        availableBeds.some((b) => b._id === prev) ? prev : availableBeds[0]._id
      );
    } else {
      setSelectedBedId('');
    }
  }, [roomDetailsQuery.data]);

  if (!bookingModalOpen || !bookingRoom) return null;

  const moveInTotal = bookingRoom.monthlyRent + bookingRoom.securityDeposit;
  const advanceAmount = Math.round((moveInTotal * advancePercent) / 100);
  const remainingDue = Math.max(0, moveInTotal - advanceAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await api.reserveBed({
        roomId: bookingRoom._id,
        ...(selectedBedId ? { bedId: selectedBedId } : {}),
        moveInDate,
        advancePercent,
        paymentGateway,
        ...(leadName.trim() ? { leadName: leadName.trim() } : {}),
        ...(leadEmail.trim() ? { leadEmail: leadEmail.trim() } : {}),
        ...(leadPhone.trim() ? { leadPhone: leadPhone.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setConfirmedBooking(res.booking);
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['room', 'details', bookingRoom._id] });
      queryClient.invalidateQueries({ queryKey: ['my', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'beds'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reservations'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete advance booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-booking-modal-title"
    >
      <div className="relative my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={closeBookingModal}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label="Close booking modal"
        >
          <X className="h-5 w-5" />
        </button>

        {confirmedBooking ? (
          <div className="space-y-5 py-2">
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h3
                id="room-booking-modal-title"
                className="mt-3 font-display text-xl font-bold text-slate-900"
              >
                Room Booked &amp; Advance Paid
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Room <span className="font-semibold">{bookingRoom.roomNumber}</span> · Bed{' '}
                <span className="font-semibold">
                  {typeof confirmedBooking.bedId === 'object' && confirmedBooking.bedId
                    ? confirmedBooking.bedId.bedCode
                    : 'Assigned'}
                </span>{' '}
                is locked for move-in on{' '}
                <span className="font-semibold">{formatShortDate(confirmedBooking.moveInDate)}</span>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600">Receipt / Transaction</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {confirmedBooking.receiptNumber} · {confirmedBooking.transactionId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Move-In Package (1st Mo Rent + Deposit)</span>
                <span className="font-mono-tabular text-slate-900">
                  {formatINR(confirmedBooking.moveInTotal ?? moveInTotal)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Advance Paid ({confirmedBooking.advancePercent}%)</span>
                <span className="font-mono-tabular">
                  {formatINR(confirmedBooking.advanceAmount ?? advanceAmount)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                <span>Remaining Balance Due at Check-In</span>
                <span className="font-mono-tabular">
                  {formatINR(confirmedBooking.remainingDueAtMoveIn ?? remainingDue)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-[#0f766e]">
                Return % &amp; Adjustment Summary
              </p>
              <p>
                • 100% of this advance is deducted from your check-in invoice.
              </p>
              <p>
                • Cancel <strong>7+ days</strong> before move-in: <strong>100% return</strong> ·{' '}
                <strong>3–6 days</strong>: <strong>75% return</strong> ·{' '}
                <strong>0–2 days</strong>: <strong>50% return</strong>.
              </p>
              <p>
                • Sign in with <span className="font-semibold">{confirmedBooking.leadEmail}</span>{' '}
                anytime to manage or cancel your reservation in the Portal.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => downloadAdvanceReceipt(confirmedBooking)}
              >
                <Download className="h-4 w-4" />
                Download Receipt
              </Button>
              <Button onClick={closeBookingModal}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="text-xs font-medium text-[#0f766e]">
                Direct PG Room Booking &amp; Instant Advance
              </p>
              <h3
                id="room-booking-modal-title"
                className="mt-0.5 font-display text-xl font-bold text-slate-900"
              >
                Book Room {bookingRoom.roomNumber} ({bookingRoom.sharingType.toUpperCase()})
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Rent {formatINR(bookingRoom.monthlyRent)}/mo · Security Deposit{' '}
                {formatINR(bookingRoom.securityDeposit)} · Lock-in {bookingRoom.lockInMonths} mo
              </p>
            </div>

            {availableBeds.length === 0 && !roomDetailsQuery.isLoading ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                No vacant beds are currently available in Room {bookingRoom.roomNumber}. You can
                schedule a tour to join the waitlist or pick another room.
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Select Vacant Bed
                    </label>
                    <Select
                      value={selectedBedId}
                      onChange={(e) => setSelectedBedId(e.target.value)}
                      disabled={roomDetailsQuery.isLoading}
                      required
                    >
                      {roomDetailsQuery.isLoading ? (
                        <option value="">Loading beds...</option>
                      ) : (
                        availableBeds.map((b) => (
                          <option key={b._id} value={b._id}>
                            Bed {b.bedCode} (Available)
                          </option>
                        ))
                      )}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Preferred Move-In Date
                    </label>
                    <Input
                      type="date"
                      min={tomorrow}
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Advance Payment Tier Selector */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Choose Advance Payment Option (% of {formatINR(moveInTotal)} Move-In Total)
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {ADVANCE_TIERS.map((tier) => {
                      const tierAmount = Math.round((moveInTotal * tier.percent) / 100);
                      const active = advancePercent === tier.percent;
                      return (
                        <button
                          key={tier.percent}
                          type="button"
                          onClick={() => setAdvancePercent(tier.percent)}
                          className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0f766e] bg-[#0f766e]/8 ring-1 ring-[#0f766e]'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900">{tier.label}</p>
                          <p className="mt-1 font-mono-tabular text-base font-bold text-[#0f766e]">
                            {formatINR(tierAmount)}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                            {tier.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Cost & How Advance Works (Return %) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">
                      Move-In Total (Rent {formatINR(bookingRoom.monthlyRent)} + Deposit{' '}
                      {formatINR(bookingRoom.securityDeposit)})
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {formatINR(moveInTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm font-bold text-[#0f766e]">
                    <span>Advance Payable Now ({advancePercent}%)</span>
                    <span className="font-mono-tabular">{formatINR(advanceAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <span className="text-slate-600">Remaining Balance Due at Check-In</span>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {formatINR(remainingDue)}
                    </span>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPolicyDetails((v) => !v)}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#0f766e] hover:underline cursor-pointer"
                    >
                      <Info className="h-3.5 w-3.5" />
                      {showPolicyDetails
                        ? 'Hide How Advance & Return % Works'
                        : 'How Advance & Return % Works'}
                    </button>

                    {showPolicyDetails && (
                      <div className="mt-2 rounded-lg border border-teal-200 bg-white p-3 text-[11px] leading-relaxed text-slate-600 space-y-1">
                        <p>
                          <strong className="text-slate-800">1. 100% Adjusted at Move-In:</strong>{' '}
                          Your full {formatINR(advanceAmount)} advance is credited toward your 1st
                          month rent &amp; refundable deposit (₹0 brokerage).
                        </p>
                        <p>
                          <strong className="text-slate-800">
                            2. Pre-Check-In Cancellation Return %:
                          </strong>{' '}
                          <strong>100% return</strong> ({formatINR(advanceAmount)}) if cancelled 7+
                          days before move-in · <strong>75% return</strong> (
                          {formatINR(Math.round(advanceAmount * 0.75))}) if cancelled 3–6 days prior
                          · <strong>50% return</strong> ({formatINR(Math.round(advanceAmount * 0.5))})
                          within 0–2 days.
                        </p>
                        <p>
                          <strong className="text-slate-800">
                            3. Security Deposit Return After Check-In:
                          </strong>{' '}
                          <strong>100% return</strong> after {bookingRoom.lockInMonths}-mo lock-in +{' '}
                          {bookingRoom.noticePeriodDays}d notice (within 7 working days);{' '}
                          <strong>50% return</strong> on early lock-in exit.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Guest / Resident Details */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <Input
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      placeholder="Riya Sharma"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                    <Input
                      type="email"
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                      placeholder="riya@example.com"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Phone</label>
                    <Input
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                      placeholder="+91 98450 00000"
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Payment Method
                    </label>
                    <Select
                      value={paymentGateway}
                      onChange={(e) =>
                        setPaymentGateway(
                          e.target.value as 'upi' | 'razorpay_mock' | 'stripe_mock'
                        )
                      }
                    >
                      <option value="upi">UPI Instant (GPay / PhonePe)</option>
                      <option value="razorpay_mock">Razorpay (Cards / Netbanking)</option>
                      <option value="stripe_mock">Stripe International Card</option>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Move-In Notes (Optional)
                    </label>
                    <Textarea
                      rows={1}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Arrival time, dietary preference..."
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-[#0f766e]" />
                    Instant bed lock &amp; refundable receipt
                  </span>
                  <div className="flex gap-2.5">
                    <Button variant="outline" onClick={closeBookingModal}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={submitting || roomDetailsQuery.isLoading || !selectedBedId}
                    >
                      <CreditCard className="h-4 w-4" />
                      {submitting
                        ? 'Processing Advance...'
                        : `Pay ${formatINR(advanceAmount)} Advance & Book`}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
