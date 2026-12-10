import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  Phone,
  Sparkles,
  TrainFront,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api } from '../lib/api.ts';

const PG_FAQS = [
  {
    q: 'How does direct advance booking and the Return % policy work?',
    a: 'You can lock any vacant bed online by paying 20%, 50%, or 100% of the Move-In Total (1st Month Rent + Refundable Security Deposit). 100% of the advance is deducted from your check-in invoice. If you cancel 7+ days before move-in you get a 100% return; 3–6 days prior earns 75% return; 0–2 days prior earns 50% return.',
  },
  {
    q: 'When and how is the security deposit refunded?',
    a: 'Upon completing the room lock-in period and serving a 30-day notice through the Resident Portal, 100% of the refundable security deposit—after deducting pending sub-meter electricity or documented damages—is transferred to your bank account within 7 working days.',
  },
  {
    q: 'How is electricity billed for shared vs. single rooms?',
    a: 'Every room has an individual digital sub-meter billed at ₹9/unit. For shared rooms, the monthly meter consumption is split equally among occupied beds.',
  },
  {
    q: 'Can I pack lunch tiffins or opt out of meals when travelling?',
    a: 'Yes. Morning tiffin packing is available before 9:30 AM, and you can toggle off upcoming meals in the Resident Portal at least 4 hours before service to earn ₹45/meal sustainability credits.',
  },
  {
    q: 'What if I work late IT shifts and return after 11:30 PM?',
    a: 'Biometric entry operates 24/7. Residents returning after 11:30 PM can generate an instant Digital Late-Entry Pass right inside the Resident Portal.',
  },
];

export function PoliciesAndLocationPage() {
  const { openTourModal } = useAuth();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const propertyQuery = useQuery({
    queryKey: ['property', 'primary'],
    queryFn: async () => (await api.getPrimaryProperty()).property ?? null,
    retry: false,
  });

  const property = propertyQuery.data ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0f766e]">
            {property?.name ?? 'Sai Teja Gents PG'} · Rules, Amenities &amp; Transit
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            House Rules, Location &amp; FAQs
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Everything you need to know about community guidelines, included amenities, tech park
            commute times from AECS Layout, and common resident questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link to="/rooms">
            <Button variant="outline" size="sm">
              Browse Rooms
            </Button>
          </Link>
          <Button size="sm" onClick={() => openTourModal()}>
            Schedule Tour
          </Button>
        </div>
      </div>

      {/* House Rules Summary */}
      {property?.houseRulesSummary && (
        <Card className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-md">
              <h2 className="font-display text-xl font-bold text-slate-900">
                Community Standards &amp; House Policy
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Have a specific policy question? Ask the floating{' '}
                <span className="font-medium text-[#0f766e]">PG Concierge</span> for instant
                verified answers cited from our rulebook.
              </p>
            </div>
            <dl className="grid flex-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Curfew &amp; Quiet Hours
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {property.houseRulesSummary.curfewTime}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Sparkles className="h-3.5 w-3.5" />
                  Visitor Guidelines
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {property.houseRulesSummary.visitorHours}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                <dt className="text-xs font-medium text-slate-500">Overnight Guests</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {property.houseRulesSummary.overnightGuestPolicy}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                <dt className="text-xs font-medium text-slate-500">Smoke &amp; Alcohol Policy</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {property.houseRulesSummary.smokingAlcoholPolicy}
                </dd>
              </div>
            </dl>
          </div>
        </Card>
      )}

      {/* Amenities & Location Connectivity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-6 sm:p-8 lg:col-span-6">
          <div>
            <p className="text-xs font-medium text-[#0f766e]">Everything Included</p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
              All-Inclusive Amenities &amp; Services
            </h2>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(property?.amenities && property.amenities.length > 0
              ? property.amenities
              : [
                  '300 Mbps Dual-Band Wi-Fi',
                  '24/7 Biometric Security & CCTV',
                  '3-Time Homestyle Meals',
                  'Power Backup (DG + Inverter)',
                  'Washing Machines & Ironing',
                  'Housekeeping 3x Weekly',
                  'Covered Two-Wheeler Parking',
                  'Co-Working & Study Lounge',
                ]
            ).map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0f766e]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col justify-between space-y-5 p-6 sm:p-8 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0f766e]">
              <TrainFront className="h-4 w-4" />
              <span>Prime Tech Corridor Location</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              {property?.name ?? 'Sai Teja Gents PG'} · AECS Layout, Bengaluru
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {property
                ? `${property.address.line1}, ${property.address.area}, ${property.address.city} - ${property.address.pincode}`
                : '4th Cross Road, AECS Layout A Block, Brookefield / Kundalahalli, Bengaluru - 560037'}
            </p>

            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-900">Kundalahalli Metro</p>
                <p className="mt-0.5 text-slate-500">~5 mins (1.4 km) · Purple Line</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-900">ITPL / EPIP &amp; Bagmane</p>
                <p className="mt-0.5 text-slate-500">10–15 mins to major Whitefield parks</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={property?.googleMapsUrl || 'https://maps.app.goo.gl/ktCURhiqvwGhwMvz8'}
              target="_blank"
              rel="noreferrer"
            >
              <Button size="sm">
                <MapPin className="h-3.5 w-3.5" />
                Open Google Maps
              </Button>
            </a>
            <a
              href={`tel:${(property?.contactPhone ?? '+91 80 4123 7890').replace(/\s+/g, '')}`}
            >
              <Button variant="outline" size="sm">
                <Phone className="h-3.5 w-3.5 text-[#0f766e]" />
                {property?.contactPhone ?? '+91 80 4123 7890'}
              </Button>
            </a>
          </div>
        </Card>
      </div>

      {/* Frequently Asked Questions */}
      <Card className="p-6 sm:p-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0f766e]">Quick Answers</p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-900 sm:text-2xl">
            Frequently Asked Questions
          </h2>
        </div>
        <div className="mt-5 divide-y divide-slate-100">
          {PG_FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.q} className="py-3.5">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                      isOpen ? 'rotate-180 text-[#0f766e]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
