import crypto from 'crypto';
import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { Bed } from '../models/Bed.ts';
import { Booking } from '../models/Booking.ts';
import { Property } from '../models/Property.ts';
import { Room } from '../models/Room.ts';
import { User } from '../models/User.ts';
import {
  ADVANCE_PERCENT_OPTIONS,
  ADVANCE_POLICY_SUMMARY,
  calculateAdvanceBreakdown,
  calculateCancellationRefund,
  type AdvancePercentOption,
} from '../utils/advancePolicy.ts';

const scheduleTourSchema = z.object({
  propertyId: z
    .string()
    .refine((val) => Types.ObjectId.isValid(val), 'Invalid propertyId')
    .optional(),
  roomId: z
    .string()
    .refine((val) => Types.ObjectId.isValid(val), 'Invalid roomId')
    .optional(),
  tourMode: z.enum(['physical', 'virtual']),
  tourSlotDate: z.string().min(4).max(40),
  tourSlotTime: z.string().trim().min(2).max(30),
  leadName: z.string().trim().min(2).max(100),
  leadEmail: z.string().trim().toLowerCase().email(),
  leadPhone: z.string().trim().min(7).max(20),
  sharingPreference: z.enum(['single', 'double', 'triple']).optional(),
  moveInTimeline: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(400).optional(),
});

const reserveBedSchema = z.object({
  roomId: z.string().refine((val) => Types.ObjectId.isValid(val), 'Invalid roomId'),
  bedId: z
    .string()
    .refine((val) => Types.ObjectId.isValid(val), 'Invalid bedId')
    .optional(),
  moveInDate: z.string().min(4).max(40),
  advancePercent: z
    .number()
    .refine(
      (v): v is AdvancePercentOption =>
        (ADVANCE_PERCENT_OPTIONS as readonly number[]).includes(v),
      'Advance percentage must be 20, 50, or 100.'
    )
    .default(20),
  paymentGateway: z.enum(['razorpay_mock', 'stripe_mock', 'upi']).default('upi'),
  leadName: z.string().trim().min(2).max(100).optional(),
  leadEmail: z.string().trim().toLowerCase().email().optional(),
  leadPhone: z.string().trim().min(7).max(20).optional(),
  notes: z.string().trim().max(400).optional(),
});

const cancelReservationSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

const createInvoiceSchema = z.object({
  userId: z.string().refine((val) => Types.ObjectId.isValid(val), 'Invalid userId'),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Expected YYYY-MM format'),
  electricityUnits: z.number().min(0).max(5000).default(0),
  mealDeduction: z.number().min(0).max(10000).default(0),
  notes: z.string().trim().max(400).optional(),
});

const payInvoiceSchema = z.object({
  paymentGateway: z.enum(['razorpay_mock', 'stripe_mock', 'upi']),
});

const updateTourStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'completed', 'converted_to_resident', 'cancelled']),
  notes: z.string().trim().max(500).optional(),
});

export async function scheduleTour(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = scheduleTourSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid tour scheduling details.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const data = parsed.data;
  const property = data.propertyId
    ? await Property.findById(data.propertyId).select('_id').lean()
    : await Property.findOne({ isActive: true }).select('_id').lean();

  if (!property) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  const booking = await Booking.create({
    bookingType: 'tour',
    propertyId: property._id,
    roomId: data.roomId ? new Types.ObjectId(data.roomId) : null,
    userId: req.user?._id ?? null,
    tourMode: data.tourMode,
    tourSlotDate: new Date(data.tourSlotDate),
    tourSlotTime: data.tourSlotTime,
    leadName: data.leadName,
    leadEmail: data.leadEmail,
    leadPhone: data.leadPhone,
    sharingPreference: data.sharingPreference,
    moveInTimeline: data.moveInTimeline,
    notes: data.notes,
    status: 'confirmed',
  });

  res.status(201).json({
    message: 'Tour scheduled successfully.',
    booking,
  });
}

export async function listTours(_req: Request, res: Response): Promise<void> {
  const tours = await Booking.find({ bookingType: 'tour' })
    .populate('roomId', 'roomNumber sharingType isAC')
    .sort({ tourSlotDate: 1, createdAt: -1 })
    .lean();

  res.json({ tours });
}

export async function updateTourStatus(req: Request, res: Response): Promise<void> {
  const id = req.params.id;
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: 'Invalid tour booking ID.' });
    return;
  }

  const parsed = updateTourStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid tour status update payload.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const booking = await Booking.findOne({ _id: id, bookingType: 'tour' });
  if (!booking) {
    res.status(404).json({ error: 'Tour booking not found.' });
    return;
  }

  booking.status = parsed.data.status;
  if (parsed.data.notes !== undefined) {
    booking.notes = parsed.data.notes;
  }
  await booking.save();

  res.json({
    message: `Tour status updated to "${booking.status}".`,
    booking,
  });
}

export async function getAdvancePolicy(_req: Request, res: Response): Promise<void> {
  res.json({
    advanceOptions: ADVANCE_PERCENT_OPTIONS,
    policy: ADVANCE_POLICY_SUMMARY,
  });
}

export async function reserveBed(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = reserveBedSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid room booking & advance payment details.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const {
    roomId,
    bedId,
    moveInDate,
    advancePercent,
    paymentGateway,
    leadName,
    leadEmail,
    leadPhone,
    notes,
  } = parsed.data;

  const resolvedName = req.user?.name ?? leadName;
  const resolvedEmail = req.user?.email ?? leadEmail;
  const resolvedPhone = req.user?.phone ?? leadPhone;

  if (!resolvedName || !resolvedEmail || !resolvedPhone) {
    res.status(400).json({
      error: 'Full name, email, and phone number are required to reserve a room.',
    });
    return;
  }

  const parsedMoveIn = new Date(moveInDate);
  if (Number.isNaN(parsedMoveIn.getTime())) {
    res.status(400).json({ error: 'Invalid move-in date.' });
    return;
  }
  const todayUtc = new Date();
  const startOfToday = new Date(
    Date.UTC(todayUtc.getUTCFullYear(), todayUtc.getUTCMonth(), todayUtc.getUTCDate())
  );
  if (parsedMoveIn.getTime() < startOfToday.getTime()) {
    res.status(400).json({ error: 'Move-in date cannot be in the past.' });
    return;
  }

  const room = await Room.findById(roomId);
  if (!room || !room.isActive) {
    res.status(404).json({ error: 'Room not found.' });
    return;
  }

  const bedQuery: Record<string, unknown> = {
    roomId: room._id,
    status: 'available',
  };
  if (bedId) {
    bedQuery._id = new Types.ObjectId(bedId);
  }

  const bed = await Bed.findOneAndUpdate(
    bedQuery,
    {
      $set: {
        status: 'reserved',
        currentTenantId: req.user?._id ?? null,
        notes: `Advance reserved by ${resolvedName} for move-in ${moveInDate.slice(0, 10)}`,
      },
    },
    { new: true }
  );

  if (!bed) {
    res.status(409).json({
      error: bedId
        ? 'The selected bed is no longer available. Please choose another bed.'
        : 'No available bed left in this room.',
    });
    return;
  }

  const breakdown = calculateAdvanceBreakdown({
    monthlyRent: room.monthlyRent,
    securityDeposit: room.securityDeposit,
    advancePercent,
  });

  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const transactionId = `${paymentGateway}_ADV_${suffix}`;
  const receiptNumber = `HS-ADV-${new Date().toISOString().slice(0, 7)}-${suffix}`;

  let createdBooking;
  try {
    createdBooking = await Booking.create({
      bookingType: 'reservation',
      propertyId: room.propertyId,
      roomId: room._id,
      bedId: bed._id,
      userId: req.user?._id ?? null,
      leadName: resolvedName,
      leadEmail: resolvedEmail,
      leadPhone: resolvedPhone,
      moveInDate: parsedMoveIn,
      monthlyRent: room.monthlyRent,
      securityDeposit: room.securityDeposit,
      moveInTotal: breakdown.moveInTotal,
      advancePercent: breakdown.advancePercent,
      advanceAmount: breakdown.advanceAmount,
      remainingDueAtMoveIn: breakdown.remainingDueAtMoveIn,
      paymentStatus: 'paid',
      paymentGateway,
      transactionId,
      paidAt: new Date(),
      receiptNumber,
      status: 'confirmed',
      notes,
    });
  } catch (err) {
    // Roll back bed reservation if booking creation fails
    await Bed.findByIdAndUpdate(bed._id, {
      $set: { status: 'available', currentTenantId: null, notes: null },
    });
    throw err;
  }

  const populatedBooking = await Booking.findById(createdBooking._id)
    .populate('propertyId', 'name address contactPhone contactEmail houseRulesSummary')
    .populate('roomId', 'roomNumber floor sharingType isAC lockInMonths noticePeriodDays')
    .populate('bedId', 'bedCode status')
    .lean();

  res.status(201).json({
    message: `Bed ${bed.bedCode} booked! Advance payment of ₹${breakdown.advanceAmount.toLocaleString(
      'en-IN'
    )} (${breakdown.advancePercent}%) confirmed.`,
    booking: populatedBooking ?? createdBooking,
    bed,
    advanceBreakdown: breakdown,
    policy: ADVANCE_POLICY_SUMMARY,
  });
}

export async function listMyBookings(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const bookings = await Booking.find({
    $or: [
      { userId: req.user._id },
      { bookingType: 'reservation', leadEmail: req.user.email },
    ],
  })
    .populate('propertyId', 'name address contactPhone contactEmail houseRulesSummary')
    .populate('roomId', 'roomNumber floor sharingType isAC lockInMonths noticePeriodDays')
    .populate('bedId', 'bedCode status')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ bookings });
}

export async function listReservations(_req: Request, res: Response): Promise<void> {
  const reservations = await Booking.find({ bookingType: 'reservation' })
    .populate('propertyId', 'name address')
    .populate('roomId', 'roomNumber floor sharingType isAC lockInMonths noticePeriodDays')
    .populate('bedId', 'bedCode status')
    .populate('userId', 'name email phone')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ reservations });
}

export async function cancelReservation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = req.params.id;
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: 'Invalid reservation ID.' });
    return;
  }

  const parsed = cancelReservationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid cancellation payload.' });
    return;
  }

  const booking = await Booking.findOne({ _id: id, bookingType: 'reservation' });
  if (!booking) {
    res.status(404).json({ error: 'Room reservation not found.' });
    return;
  }

  const isOwner =
    booking.userId?.toString() === req.user._id.toString() ||
    (!booking.userId && booking.leadEmail === req.user.email);
  if (req.user.role !== 'admin' && !isOwner) {
    res.status(403).json({ error: 'You can only cancel your own room reservations.' });
    return;
  }

  if (booking.status === 'cancelled') {
    res.status(409).json({ error: 'This reservation has already been cancelled.' });
    return;
  }
  if (booking.status === 'checked_in' || booking.status === 'converted_to_resident') {
    res.status(409).json({
      error: 'Checked-in reservations cannot be cancelled here; please submit a move-out notice.',
    });
    return;
  }

  const advancePaid = booking.advanceAmount ?? 0;
  const refund =
    advancePaid > 0
      ? calculateCancellationRefund({
        advanceAmount: advancePaid,
        moveInDate: booking.moveInDate ?? new Date(),
      })
      : {
        daysBeforeMoveIn: 0,
        refundPercent: 100,
        retainedPercent: 0,
        refundAmount: 0,
        retainedAmount: 0,
        tierLabel: 'No advance paid (free cancellation)',
      };

  booking.status = 'cancelled';
  if (advancePaid > 0) {
    booking.paymentStatus = refund.refundPercent === 100 ? 'refunded' : 'partially_refunded';
  }
  booking.refundPercent = refund.refundPercent;
  booking.refundAmount = refund.refundAmount;
  booking.cancelledAt = new Date();
  if (parsed.data.reason) {
    booking.cancellationReason = parsed.data.reason;
  }
  await booking.save();

  if (booking.bedId) {
    await Bed.findOneAndUpdate(
      { _id: booking.bedId, status: 'reserved' },
      { $set: { status: 'available', currentTenantId: null, notes: null } },
      { new: true }
    );
  }

  const populated = await Booking.findById(booking._id)
    .populate('propertyId', 'name address')
    .populate('roomId', 'roomNumber floor sharingType isAC')
    .populate('bedId', 'bedCode status')
    .lean();

  res.json({
    message:
      advancePaid > 0
        ? `Reservation cancelled. ${refund.refundPercent}% advance return (₹${refund.refundAmount.toLocaleString(
          'en-IN'
        )}) initiated.`
        : 'Reservation cancelled and bed released.',
    booking: populated ?? booking,
    refund,
  });
}

export async function listInvoices(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const filter: Record<string, unknown> = { bookingType: 'invoice' };
  if (req.user.role !== 'admin') {
    filter.userId = req.user._id;
  }

  const invoices = await Booking.find(filter)
    .populate('userId', 'name email phone')
    .populate('propertyId', 'name address')
    .populate('roomId', 'roomNumber sharingType isAC electricityRatePerUnit')
    .populate('bedId', 'bedCode')
    .sort({ billingMonth: -1, createdAt: -1 })
    .lean();

  res.json({ invoices });
}

export async function createInvoice(req: Request, res: Response): Promise<void> {
  const parsed = createInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid invoice payload.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { userId, billingMonth, electricityUnits, mealDeduction, notes } = parsed.data;
  const resident = await User.findById(userId);
  if (!resident || !resident.assignedRoomId || !resident.assignedPropertyId) {
    res.status(400).json({ error: 'Resident does not have an assigned room.' });
    return;
  }

  const room = await Room.findById(resident.assignedRoomId).lean();
  const property = await Property.findById(resident.assignedPropertyId).lean();
  if (!room || !property) {
    res.status(404).json({ error: 'Assigned room or property not found.' });
    return;
  }

  const baseRent = room.monthlyRent;
  const electricityCharge = Math.round(electricityUnits * room.electricityRatePerUnit);
  const gstRate = property.houseRulesSummary?.gstRatePercent ?? 0;
  const subtotal = Math.max(0, baseRent + electricityCharge - mealDeduction);
  const gstAmount = Math.round((subtotal * gstRate) / 100);
  const totalAmount = subtotal + gstAmount;

  const invoice = await Booking.create({
    bookingType: 'invoice',
    propertyId: property._id,
    roomId: room._id,
    bedId: resident.assignedBedId ?? null,
    userId: resident._id,
    billingMonth,
    baseRent,
    electricityUnits,
    electricityCharge,
    mealDeduction,
    gstAmount,
    totalAmount,
    paymentStatus: 'unpaid',
    hraEligible: true,
    status: 'pending',
    notes,
  });

  res.status(201).json({
    message: 'Monthly rent invoice generated.',
    invoice,
  });
}

export async function payInvoice(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const id = req.params.id;
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: 'Invalid invoice ID.' });
    return;
  }

  const parsed = payInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment gateway selection.' });
    return;
  }

  const invoice = await Booking.findOne({ _id: id, bookingType: 'invoice' });
  if (!invoice) {
    res.status(404).json({ error: 'Invoice not found.' });
    return;
  }

  if (
    req.user.role !== 'admin' &&
    invoice.userId?.toString() !== req.user._id.toString()
  ) {
    res.status(403).json({ error: 'You can only pay your own invoices.' });
    return;
  }

  if (invoice.paymentStatus === 'paid') {
    res.status(409).json({ error: 'This invoice is already paid.' });
    return;
  }

  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  invoice.paymentStatus = 'paid';
  invoice.paymentGateway = parsed.data.paymentGateway;
  invoice.transactionId = `${parsed.data.paymentGateway}_${suffix}`;
  invoice.paidAt = new Date();
  invoice.receiptNumber = `HS-HRA-${invoice.billingMonth ?? '2026'}-${suffix}`;
  invoice.status = 'completed';
  await invoice.save();

  res.json({
    message: 'Payment successful. HRA/GST receipt is ready for download.',
    invoice,
  });
}
