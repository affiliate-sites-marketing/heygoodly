import Link from 'next/link';
import { Compass, ArrowLeft } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function GlobalNotFound() {
  return (
    <div className="bg-[#f8fafc] min-h-screen py-24 px-4">
      <div className="max-w-xl mx-auto text-center space-y-5 bg-white border border-slate-200 rounded-3xl p-10 shadow-xs">
        <Compass size={44} className="mx-auto text-slate-300" />
        <p className="text-xs font-black uppercase tracking-widest text-brand-primary">404 Error</p>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
          Page Not Found
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          The page you requested could not be found. It may have been moved, deleted, or the URL may be incorrect.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={ROUTES.PUBLIC.HOME}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold rounded-xl transition"
          >
            <ArrowLeft size={14} />
            <span>Back to Home</span>
          </Link>
          <Link
            href={ROUTES.PUBLIC.STORES}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition"
          >
            <span>Browse Stores</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
