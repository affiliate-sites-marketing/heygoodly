import Link from 'next/link';
import { ArrowLeft, Store as StoreIcon } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function StoreNotFound() {
  return (
    <div className="bg-[#f4f5f7] min-h-screen py-20">
      <div className="max-w-xl mx-auto px-4 text-center space-y-5 bg-white border border-slate-200 rounded-3xl p-10 shadow-xs">
        <StoreIcon size={44} className="mx-auto text-slate-300" />
        <h1 className="text-2xl font-black text-slate-950 tracking-tight">
          Store Not Found
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          This merchant profile could not be found or is currently inactive in our partner directory.
        </p>
        <div className="pt-2">
          <Link
            href={ROUTES.PUBLIC.STORES}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold rounded-xl transition"
          >
            <ArrowLeft size={14} />
            <span>Browse All Partner Stores</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
