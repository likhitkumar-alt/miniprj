import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Calculator,
  MapPin,
  Shield,
  ShieldCheck,
  Utensils,
  Wifi,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api } from '../lib/api.ts';
import { GENERATED_IMAGES } from '../lib/images.ts';
import { formatINR } from '../lib/utils.ts';

export function HomePage() {
  const { openTourModal } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const propertyQuery = useQuery({
    queryKey: ['property', 'primary'],
    queryFn: async () => (await api.getPrimaryProperty()).property ?? null,
    retry: false,
  });

  const roomsQuery = useQuery({
    queryKey: ['rooms', 'overview'],
    queryFn: async () => (await api.listRooms()).rooms ?? [],
    retry: false,
  });

  const property = propertyQuery.data ?? null;
  const rooms = roomsQuery.data ?? [];

  const stats = useMemo(() => {
    const vacantTotal = rooms.reduce((sum, r) => sum + r.vacantBedsCount, 0);
    const minRent = rooms.length > 0 ? Math.min(...rooms.map((r) => r.monthlyRent)) : 9500;
    return { vacantTotal, minRent };
  }, [rooms]);

  const dbUnavailable = propertyQuery.isError || roomsQuery.isError;
  const dbErrorText =
    (propertyQuery.error instanceof Error ? propertyQuery.error.message : null) ??
    (roomsQuery.error instanceof Error ? roomsQuery.error.message : null);

  return (
    <div className="space-y-12 pb-16">
      {dbUnavailable && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">MongoDB connection pending</p>
              <p className="mt-0.5 text-amber-800">{dbErrorText}</p>
            </div>
          </div>
        </div>
      )}

      {!propertyQuery.isLoading && !property && !dbUnavailable && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <Card className="flex flex-col gap-4 border-teal-200 bg-teal-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-base font-bold text-slate-900">
                No PG property configured yet
              </p>
              <p className="mt-0.5 text-sm text-slate-600">
                Sign in or claim the owner admin account to add your real PG property, rooms, and
                weekly menu.
              </p>
            </div>
            <Link to="/auth" className="shrink-0">
              <Button size="sm">Open Owner Setup</Button>
            </Link>
          </Card>
        </div>
      )}

      {/* Hero Split */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between space-y-6 lg:col-span-6 lg:py-4">
            <div className="space-y-4">
              <p className="text-sm font-medium text-[#0f766e]">
                {property
                  ? `${property.address.area}, ${property.address.city} · Managed Gents PG`
                  : 'AECS Layout A Block, Brookefield, Bengaluru · Managed Gents PG'}
              </p>
              <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance]">
                Move-in ready co-living with transparent pricing and homestyle meals
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-600">
                {property?.description ??
                  'Biometric security, 300 Mbps dual-band Wi-Fi, freshly cooked Veg/Non-Veg/Jain dining, and zero-brokerage digital leases.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/rooms">
                <Button size="lg">Browse &amp; Book Rooms</Button>
              </Link>
              <Button variant="outline" size="lg" onClick={() => openTourModal()}>
                Schedule a 1-Click Tour
              </Button>
              <a
                href={property?.googleMapsUrl || 'https://maps.app.goo.gl/ktCURhiqvwGhwMvz8'}
                target="_blank"
                rel="noreferrer"
              >
                <Button variant="ghost" size="lg">
                  <MapPin className="h-4 w-4 text-[#0f766e]" />
                  Directions
                </Button>
              </a>
            </div>

            {/* Proof Metrics */}
            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
              <div>
                <p className="text-xs text-slate-500">Starting Rent</p>
                <p className="mt-0.5 font-mono-tabular text-xl font-bold text-slate-900">
                  {formatINR(stats.minRent)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Live Open Beds</p>
                <p className="mt-0.5 font-mono-tabular text-xl font-bold text-[#0f766e]">
                  {rooms.length > 0 ? stats.vacantTotal : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Deposit Refund</p>
                <p className="mt-0.5 font-mono-tabular text-xl font-bold text-slate-900">
                  {property?.houseRulesSummary?.securityDepositRefundDays ?? 7} Days
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-96 lg:h-full">
              {!heroImgFailed ? (
                <img
                  src={property?.heroImageUrl || GENERATED_IMAGES.heroLounge}
                  alt="Sai Teja Gents PG dining hall and lounge"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-slate-100 text-slate-500">
                  Sai Teja Gents PG Lounge
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Highlights Strip */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Wifi, title: '300 Mbps Dual-Band Wi-Fi', sub: 'Mesh node on every floor' },
            { icon: Utensils, title: '3 Fresh Meals Daily', sub: 'Veg, Non-Veg & Jain kitchen' },
            { icon: Shield, title: '24/7 Biometric Access', sub: 'CCTV & digital late-entry pass' },
            {
              icon: MapPin,
              title: property?.address.landmarks?.[0] ?? 'AECS Layout A Block (EPIP Zone)',
              sub: property
                ? `${property.address.area}, ${property.address.city}`
                : '5 mins to Kundalahalli Metro & ITPL',
            },
          ].map((item) => (
            <Card key={item.title} className="flex items-start gap-3.5 p-4">
              <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#0f766e]" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{item.sub}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Dedicated Page Hub */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-2">
              <BedDouble className="h-5 w-5 text-[#0f766e]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Rooms &amp; Direct Booking
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                {rooms.length} room tiers with {stats.vacantTotal} open beds. Lock a bed directly
                with 20%, 50%, or 100% advance.
              </p>
            </div>
            <Link to="/rooms" className="mt-5">
              <Button size="sm" className="w-full">
                Explore Rooms
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>

          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-2">
              <Calculator className="h-5 w-5 text-[#0f766e]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Cost &amp; Return % Estimator
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Calculate rent, sub-meter electricity, security deposit, and cancellation return %
                before paying.
              </p>
            </div>
            <Link to="/calculator" className="mt-5">
              <Button variant="outline" size="sm" className="w-full">
                Open Calculator
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>

          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-2">
              <Utensils className="h-5 w-5 text-[#0f766e]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Weekly Dining Menu
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Browse Monday–Sunday Veg, Non-Veg &amp; Jain meals, timings, and zero-waste opt-out
                credits.
              </p>
            </div>
            <Link to="/dining" className="mt-5">
              <Button variant="outline" size="sm" className="w-full">
                View Food Menu
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>

          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-2">
              <ShieldCheck className="h-5 w-5 text-[#0f766e]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Rules, Location &amp; FAQs
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Read house policies, included amenities, AECS Layout transit times, and common FAQs.
              </p>
            </div>
            <Link to="/policies" className="mt-5">
              <Button variant="outline" size="sm" className="w-full">
                View Rules &amp; Info
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>
        </div>
      </section>
    </div>
  );
}
