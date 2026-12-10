import { MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';

export function Footer() {
  const { openTourModal } = useAuth();

  return (
    <footer className="border-t border-slate-200 bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="space-y-2.5 md:col-span-5">
            <p className="font-display text-lg font-bold text-slate-900">Sai Teja Gents PG</p>
            <p className="text-sm leading-relaxed text-slate-600">
              Managed executive gents accommodation on 4th Cross Road, AECS Layout A Block,
              Brookefield / Kundalahalli, Bengaluru 560037.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
              <a
                href="tel:+918041237890"
                className="inline-flex items-center gap-1.5 hover:text-[#0f766e]"
              >
                <Phone className="h-3.5 w-3.5 text-[#0f766e]" />
                +91 80 4123 7890
              </a>
              <a
                href="https://maps.app.goo.gl/ktCURhiqvwGhwMvz8"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#0f766e] hover:underline"
              >
                <MapPin className="h-3.5 w-3.5" />
                View on Google Maps
              </a>
            </div>
          </div>

          <div className="space-y-2.5 md:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Explore PG
            </p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/rooms" className="hover:text-slate-900">
                  Rooms &amp; Direct Advance Booking
                </Link>
              </li>
              <li>
                <Link to="/calculator" className="hover:text-slate-900">
                  Cost Estimator &amp; Return %
                </Link>
              </li>
              <li>
                <Link to="/dining" className="hover:text-slate-900">
                  Weekly Dining Menu
                </Link>
              </li>
              <li>
                <Link to="/policies" className="hover:text-slate-900">
                  House Rules, Location &amp; FAQs
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Quick Actions
            </p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => openTourModal()}
                  className="font-medium text-[#0f766e] hover:underline cursor-pointer"
                >
                  Schedule a Physical or Virtual Tour
                </button>
              </li>
              <li>
                <Link to="/auth" className="hover:text-slate-900">
                  Resident / Guest Sign In
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-slate-900">
                  Owner &amp; Warden Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Sai Teja Gents PG, AECS Layout, Bengaluru.</p>
          <p>Zero brokerage · 0% GST HRA receipts · Transparent sub-meter billing</p>
        </div>
      </div>
    </footer>
  );
}
