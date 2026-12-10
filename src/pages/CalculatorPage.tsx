import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PricingCalculator } from '../components/public/PricingCalculator.tsx';
import { Button } from '../components/ui/primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api } from '../lib/api.ts';
import type { RoomData } from '../types/pg.ts';

export function CalculatorPage() {
  const { openTourModal, openBookingModal } = useAuth();
  const [selectedRoom, setSelectedRoom] = useState<RoomData | null>(null);

  const roomsQuery = useQuery({
    queryKey: ['rooms', 'calculator'],
    queryFn: async () => (await api.listRooms()).rooms ?? [],
    retry: false,
  });

  const rooms = roomsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0f766e]">
            Transparent Pricing &amp; Advance Rules
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Cost Estimator &amp; Advance Return %
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Calculate your exact monthly rent, sub-meter electricity, move-in deposit, and advance
            cancellation return percentages before booking.
          </p>
        </div>

        <Link to="/rooms" className="shrink-0">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Rooms
          </Button>
        </Link>
      </div>

      {roomsQuery.isError && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Unable to load room tariffs</p>
            <p className="mt-0.5 text-amber-800">
              {roomsQuery.error instanceof Error
                ? roomsQuery.error.message
                : 'Database connection pending.'}
            </p>
          </div>
        </div>
      )}

      <PricingCalculator
        rooms={rooms}
        selectedRoom={selectedRoom}
        onSelectRoom={setSelectedRoom}
        onScheduleTour={(r) =>
          openTourModal({
            roomId: r._id,
            roomNumber: r.roomNumber,
            sharingPreference: r.sharingType,
          })
        }
        onBookRoom={(r) => openBookingModal(r)}
      />

      {/* How Direct Advance Booking & Return % Works */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0f766e]">Transparent Advance &amp; Refund Rules</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
            How Direct Room Advance &amp; Return % Works
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Lock any vacant bed online by paying 20%, 50%, or 100% of the Move-In Total (1st Month
            Rent + Refundable Security Deposit). 100% of your advance goes toward your move-in bill.
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-[#0f766e]">Step 1 · Bed Lock</p>
            <p className="mt-1 font-display text-base font-bold text-slate-900">
              20% / 50% / 100%
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Choose 20% token lock, 50% advance, or 100% prepayment. Remaining balance is paid at
              check-in.
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="text-xs font-semibold text-emerald-800">Cancel 7+ Days Prior</p>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700">100% Return</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Full advance refunded if you cancel at least 7 days before your scheduled move-in date.
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <p className="text-xs font-semibold text-amber-800">Cancel 3–6 Days Prior</p>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700">75% Return</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              75% of advance refunded; 25% retained toward holding the vacant bed off the market.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-700">0–2 Days / Post-Check-In</p>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
              50% / 100%
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              50% return if cancelled within 0–2 days of move-in. Post check-in, 100% deposit
              returns after lock-in + 30d notice (50% on early exit).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
