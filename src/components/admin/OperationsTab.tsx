import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Calendar, Receipt, UserPlus, Wrench } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatINR, formatShortDate } from '../../lib/utils.ts';
import type {
  RoomReservationData,
  TicketData,
  TourBookingData,
  UserProfile,
} from '../../types/pg.ts';
import { Button, Card, Input, Select } from '../ui/primitives.tsx';
import type { OnboardPrefill } from './OnboardResidentModal.tsx';

type TourStatus = 'pending' | 'confirmed' | 'completed' | 'converted_to_resident' | 'cancelled';

interface OperationsTabProps {
  tickets: TicketData[];
  tours: TourBookingData[];
  reservations: RoomReservationData[];
  residents: UserProfile[];
  hasAvailableBed: boolean;
  onConvertTourToResident: (prefill: OnboardPrefill) => void;
}

export function OperationsTab({
  tickets,
  tours,
  reservations,
  residents,
  hasAvailableBed,
  onConvertTourToResident,
}: OperationsTabProps) {
  const queryClient = useQueryClient();
  const [tourFilter, setTourFilter] = useState<'all' | TourStatus>('all');
  const [opNotice, setOpNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const activeResidents = residents.filter((r) => r.role === 'resident' && r.assignedRoomId);
  const [invoiceResidentId, setInvoiceResidentId] = useState('');
  const [invoiceMonth, setInvoiceMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [invoiceUnits, setInvoiceUnits] = useState(85);
  const [invoiceMealCredit, setInvoiceMealCredit] = useState(0);

  const generateInvoiceMutation = useMutation({
    mutationFn: api.createInvoice,
    onSuccess: (res) => {
      setOpNotice({ type: 'ok', text: res.message });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (err) => {
      setOpNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to generate invoice.',
      });
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof api.updateTicket>[1];
    }) => api.updateTicket(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tickets'] }),
  });

  const updateTourMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TourStatus }) =>
      api.updateTourStatus(id, { status }),
    onSuccess: (res) => {
      setOpNotice({ type: 'ok', text: res.message });
      queryClient.invalidateQueries({ queryKey: ['admin', 'tours'] });
    },
    onError: (err) => {
      setOpNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update tour status.',
      });
    },
  });

  const cancelReservationMutation = useMutation({
    mutationFn: (id: string) => api.cancelReservation(id, 'Cancelled by admin'),
    onSuccess: (res) => {
      setOpNotice({ type: 'ok', text: res.message });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reservations'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'beds'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
    onError: (err) => {
      setOpNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to cancel reservation.',
      });
    },
  });

  const filteredTours =
    tourFilter === 'all' ? tours : tours.filter((t) => t.status === tourFilter);

  return (
    <div className="space-y-4">
      {opNotice && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            opNotice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {opNotice.text}
        </div>
      )}

      {/* Generate Monthly Rent & Sub-Meter Invoice */}
      <Card className="p-6">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
          <Receipt className="h-4 w-4 text-[#0f766e]" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Generate Monthly Rent &amp; Electricity Invoice
          </h2>
        </div>

        {activeResidents.length === 0 ? (
          <p className="pt-4 text-sm text-slate-500">
            No active residents with an assigned room yet.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const targetId = invoiceResidentId || activeResidents[0].id;
              generateInvoiceMutation.mutate({
                userId: targetId,
                billingMonth: invoiceMonth,
                electricityUnits: Number(invoiceUnits) || 0,
                mealDeduction: Number(invoiceMealCredit) || 0,
              });
            }}
            className="mt-4 grid gap-3 sm:grid-cols-6 sm:items-end"
          >
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Resident</label>
              <Select
                value={invoiceResidentId || activeResidents[0].id}
                onChange={(e) => setInvoiceResidentId(e.target.value)}
              >
                {activeResidents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (Room{' '}
                    {typeof r.assignedRoomId === 'object' && r.assignedRoomId
                      ? r.assignedRoomId.roomNumber
                      : '—'}
                    )
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Billing Month</label>
              <Input
                type="month"
                value={invoiceMonth}
                onChange={(e) => setInvoiceMonth(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Sub-Meter Units
              </label>
              <Input
                type="number"
                min={0}
                max={5000}
                value={invoiceUnits}
                onChange={(e) => setInvoiceUnits(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Meal Credit (₹)
              </label>
              <Input
                type="number"
                min={0}
                max={10000}
                value={invoiceMealCredit}
                onChange={(e) => setInvoiceMealCredit(Number(e.target.value))}
              />
            </div>
            <div>
              <Button
                type="submit"
                size="md"
                className="w-full"
                disabled={generateInvoiceMutation.isPending}
              >
                {generateInvoiceMutation.isPending ? 'Generating...' : 'Issue Bill'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Room Reservations & Advance Payments */}
      <Card className="p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <BedDouble className="h-4 w-4 text-[#0f766e]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Room Reservations &amp; Advance Payments ({reservations.length})
            </h2>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {reservations.map((res) => {
            const roomObj = typeof res.roomId === 'object' && res.roomId ? res.roomId : null;
            const bedObj = typeof res.bedId === 'object' && res.bedId ? res.bedId : null;
            const canAct = res.status === 'confirmed' || res.status === 'pending';

            return (
              <div
                key={res._id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {res.leadName ?? 'Guest'}{' '}
                    <span className="ml-1.5 font-mono-tabular text-xs font-medium text-[#0f766e]">
                      Room {roomObj?.roomNumber ?? '—'} · Bed {bedObj?.bedCode ?? '—'}
                    </span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        res.status === 'cancelled'
                          ? 'bg-red-50 text-red-700'
                          : res.status === 'checked_in'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-teal-50 text-[#0f766e]'
                      }`}
                    >
                      {res.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {res.leadPhone ?? '—'} · {res.leadEmail ?? '—'} · Move-in:{' '}
                    {formatShortDate(res.moveInDate)}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-xs text-slate-700">
                    Advance Paid ({res.advancePercent ?? 0}%):{' '}
                    <strong className="text-emerald-700">
                      {formatINR(res.advanceAmount ?? 0)}
                    </strong>{' '}
                    · Due at Check-In: <strong>{formatINR(res.remainingDueAtMoveIn ?? 0)}</strong>
                    {res.status === 'cancelled' && res.refundPercent !== undefined
                      ? ` · Refunded ${res.refundPercent}% (${formatINR(res.refundAmount ?? 0)})`
                      : ''}
                  </p>
                </div>

                {canAct && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onConvertTourToResident({
                          name: res.leadName,
                          email: res.leadEmail,
                          phone: res.leadPhone,
                          bedId: bedObj?._id,
                          reservationId: res._id,
                          advanceAmount: res.advanceAmount ?? 0,
                        })
                      }
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Check In &amp; Credit Advance
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={cancelReservationMutation.isPending}
                      onClick={() => cancelReservationMutation.mutate(res._id)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      Cancel &amp; Refund
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
          {reservations.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">
              No direct room reservations yet.
            </p>
          )}
        </div>
      </Card>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Tour Requests & Lead Conversion */}
        <Card className="p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#0f766e]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Tour Requests ({filteredTours.length})
              </h2>
            </div>

            <Select
              className="h-9 w-44 text-xs"
              value={tourFilter}
              onChange={(e) => setTourFilter(e.target.value as 'all' | TourStatus)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="converted_to_resident">Converted to Resident</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {filteredTours.map((tour) => {
              const isConverted = tour.status === 'converted_to_resident';
              const isCancelled = tour.status === 'cancelled';

              return (
                <div key={tour._id} className="space-y-2.5 py-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {tour.leadName}{' '}
                        <span className="ml-1.5 text-xs font-medium text-[#0f766e]">
                          {tour.tourMode.toUpperCase()}
                        </span>
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs text-slate-600">
                        {formatShortDate(tour.tourSlotDate)} · {tour.tourSlotTime}
                        {tour.roomId?.roomNumber ? ` · Room ${tour.roomId.roomNumber}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {tour.leadPhone} · {tour.leadEmail}
                        {tour.sharingPreference ? ` · Prefers ${tour.sharingPreference}` : ''}
                      </p>
                      {tour.notes && (
                        <p className="mt-1 text-xs text-slate-600">Note: {tour.notes}</p>
                      )}
                    </div>

                    <Select
                      className="h-8 w-44 text-xs"
                      value={tour.status}
                      disabled={updateTourMutation.isPending}
                      onChange={(e) =>
                        updateTourMutation.mutate({
                          id: tour._id,
                          status: e.target.value as TourStatus,
                        })
                      }
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="converted_to_resident">Converted to Resident</option>
                      <option value="cancelled">Cancelled</option>
                    </Select>
                  </div>

                  {!isConverted && !isCancelled && (
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!hasAvailableBed}
                        onClick={() =>
                          onConvertTourToResident({
                            name: tour.leadName,
                            email: tour.leadEmail,
                            phone: tour.leadPhone,
                            tourBookingId: tour._id,
                          })
                        }
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {hasAvailableBed ? 'Convert to Resident' : 'No Vacant Bed'}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
            {filteredTours.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-500">
                No tour requests match this filter.
              </p>
            )}
          </div>
        </Card>

        {/* Maintenance Queue */}
        <Card className="p-6 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <Wrench className="h-4 w-4 text-[#0f766e]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Maintenance Queue ({tickets.length})
            </h2>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {tickets.map((t) => (
              <div key={t._id} className="space-y-2 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      Room {t.roomId?.roomNumber ?? '—'} · {t.residentId?.name ?? 'Resident'} ·{' '}
                      {t.category} · {t.priority.toUpperCase()}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{t.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{t.description}</p>
                  </div>
                  <Select
                    className="h-8 w-36 shrink-0 text-xs"
                    value={t.status}
                    onChange={(e) =>
                      updateTicketMutation.mutate({
                        id: t._id,
                        payload: { status: e.target.value as TicketData['status'] },
                      })
                    }
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </Select>
                </div>
              </div>
            ))}
            {tickets.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-500">
                No maintenance tickets open.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
